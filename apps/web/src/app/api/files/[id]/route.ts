import { StorageError } from "@/lib/uploads/server/errors";
import { errorResponse } from "@/lib/uploads/server/http";
import { getFileStorage } from "@/lib/uploads/server";
import { isValidFileId } from "@/lib/uploads/server/local-storage";
import { getSession } from "@/lib/auth/request";
import { hasValidServiceToken } from "@/lib/auth/service-token";
import { normalizeEmail } from "@/lib/auth/email";
import type { StoredFile } from "@/lib/uploads/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function encodeContentDisposition(filename: string): string {
  const ascii = filename.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  const encoded = encodeURIComponent(filename).replace(
    /['()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`
  );

  return `inline; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}

function buildHeaders(metadata: StoredFile, byteLength: number): Headers {
  const headers = new Headers();
  headers.set("Content-Type", metadata.mimeType);
  headers.set("Content-Length", String(byteLength));
  headers.set("Accept-Ranges", "bytes");
  headers.set("Cache-Control", "private, max-age=31536000, immutable");
  headers.set("ETag", `"${metadata.id}"`);
  headers.set("X-Content-Type-Options", "nosniff");
  // Attachments are user content, and PDF can carry active content. `sandbox`
  // neutralizes scripts/plugins while still allowing inline rendering.
  headers.set("Content-Security-Policy", "sandbox");
  headers.set(
    "Content-Disposition",
    encodeContentDisposition(metadata.filename)
  );
  return headers;
}

function toArrayBuffer(data: Uint8Array): ArrayBuffer {
  const body = new ArrayBuffer(data.byteLength);
  new Uint8Array(body).set(data);
  return body;
}

type ByteRange = { start: number; end: number };

/**
 * Parses a single RFC 7233 byte range. Multiple ranges are not supported and
 * fall back to a full `200 OK` response.
 */
function parseByteRange(
  header: string,
  size: number
): ByteRange | "invalid" | null {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match) {
    return null;
  }

  const [, startRaw, endRaw] = match;
  if (startRaw === "" && endRaw === "") {
    return null;
  }

  if (size <= 0) {
    return "invalid";
  }

  if (startRaw === "") {
    const suffixLength = Number(endRaw);
    if (!Number.isInteger(suffixLength) || suffixLength <= 0) {
      return "invalid";
    }

    return { start: Math.max(size - suffixLength, 0), end: size - 1 };
  }

  const start = Number(startRaw);
  if (!Number.isInteger(start) || start < 0 || start >= size) {
    return "invalid";
  }

  if (endRaw === "") {
    return { start, end: size - 1 };
  }

  const parsedEnd = Number(endRaw);
  if (!Number.isInteger(parsedEnd) || parsedEnd < start) {
    return "invalid";
  }

  return { start, end: Math.min(parsedEnd, size - 1) };
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
): Promise<Response> {
  const { id } = await params;

  if (!isValidFileId(id)) {
    return errorResponse(400, "INVALID_FILE_ID", "Invalid file id.");
  }

  try {
    const file = await getFileStorage().read(id);
    if (!file) {
      return errorResponse(404, "NOT_FOUND", "File not found.");
    }

    // Two ways in: the owning user session, or the agent's service token.
    // A mismatch returns 404 (not 403) so the response does not confirm that
    // the file exists. Files without an owner are agent-only.
    const ownerEmail = file.metadata.ownerEmail;
    const session = ownerEmail ? await getSession() : null;
    const isOwner =
      !!session &&
      !!ownerEmail &&
      normalizeEmail(session.email) === normalizeEmail(ownerEmail);

    if (!isOwner && !hasValidServiceToken(request.headers)) {
      return errorResponse(404, "NOT_FOUND", "File not found.");
    }

    const total = file.data.byteLength;
    const headers = buildHeaders(file.metadata, total);
    const rangeHeader = request.headers.get("range");

    if (rangeHeader) {
      const range = parseByteRange(rangeHeader, total);

      if (range === "invalid") {
        const errorHeaders = new Headers(headers);
        errorHeaders.delete("Content-Length");
        errorHeaders.set("Content-Range", `bytes */${total}`);
        return new Response(null, { status: 416, headers: errorHeaders });
      }

      if (range) {
        const chunk = file.data.slice(range.start, range.end + 1);
        headers.set("Content-Length", String(chunk.byteLength));
        headers.set(
          "Content-Range",
          `bytes ${range.start}-${range.end}/${total}`
        );
        return new Response(toArrayBuffer(chunk), { status: 206, headers });
      }
    }

    return new Response(toArrayBuffer(file.data), {
      status: 200,
      headers,
    });
  } catch (error) {
    if (error instanceof StorageError && error.code === "INVALID_FILE_ID") {
      return errorResponse(400, "INVALID_FILE_ID", "Invalid file id.");
    }

    console.error("Failed to read uploaded file:", error);
    return errorResponse(500, "STORAGE_ERROR", "Failed to read file.");
  }
}
