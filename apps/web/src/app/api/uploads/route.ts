import { getMaxUploadBytes } from "@/lib/uploads/server/config";
import { UploadValidationError } from "@/lib/uploads/server/errors";
import { errorResponse, toErrorResponse } from "@/lib/uploads/server/http";
import { getFileStorage } from "@/lib/uploads/server";
import { validateAttachmentFile } from "@/lib/uploads/server/validation";
import { getAttachmentKindFromMime } from "@/lib/uploads/mime";
import { getSession } from "@/lib/auth/request";
import type {
  AttachmentKind,
  ChatAttachment,
  StoredFile,
} from "@/lib/uploads/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_MULTIPART_OVERHEAD = 1024 * 1024;

function toAttachment(stored: StoredFile): ChatAttachment {
  return {
    id: stored.id,
    kind: getAttachmentKindFromMime(stored.mimeType) ?? "image",
    filename: stored.filename,
    mimeType: stored.mimeType,
    size: stored.size,
    url: `/api/files/${stored.id}`,
    createdAt: stored.createdAt,
  };
}

function formatMegabytes(bytes: number): string {
  const megabytes = bytes / (1024 * 1024);
  return `${Number.isInteger(megabytes) ? megabytes : megabytes.toFixed(1)} MB`;
}

/**
 * Authenticated upload endpoint. The session email is stored as the file owner
 * so `/api/files/[id]` can enforce per-user access.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const session = await getSession();
    if (!session) {
      return errorResponse(401, "UNAUTHORIZED", "Authentication required.");
    }

    const maxBytesByKind: Record<AttachmentKind, number> = {
      image: getMaxUploadBytes("image"),
      audio: getMaxUploadBytes("audio"),
      pdf: getMaxUploadBytes("pdf"),
      document: getMaxUploadBytes("document"),
      text: getMaxUploadBytes("text"),
    };
    const hardLimit = Math.max(
      maxBytesByKind.image,
      maxBytesByKind.audio,
      maxBytesByKind.pdf,
      maxBytesByKind.document,
      maxBytesByKind.text
    );
    const contentLength = Number(request.headers.get("content-length") ?? 0);

    if (
      Number.isFinite(contentLength) &&
      contentLength > hardLimit + MAX_MULTIPART_OVERHEAD
    ) {
      throw new UploadValidationError(
        "FILE_TOO_LARGE",
        `File must be ${formatMegabytes(hardLimit)} or smaller.`
      );
    }

    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().includes("multipart/form-data")) {
      throw new UploadValidationError(
        "INVALID_REQUEST",
        "Expected multipart/form-data."
      );
    }

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      throw new UploadValidationError(
        "INVALID_FILE",
        "Unable to read the uploaded file."
      );
    }

    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw new UploadValidationError(
        "INVALID_FILE",
        'The multipart field "file" is required.'
      );
    }

    const validated = await validateAttachmentFile(file, maxBytesByKind);
    const stored = await getFileStorage().save({
      ...validated,
      ownerEmail: session.email,
    });

    return Response.json({ attachment: toAttachment(stored) }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
