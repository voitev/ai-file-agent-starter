import {
  DEFAULT_MAX_AUDIO_UPLOAD_BYTES,
  DEFAULT_MAX_IMAGE_UPLOAD_BYTES,
  DEFAULT_MAX_PDF_UPLOAD_BYTES,
  DEFAULT_MAX_TEXT_UPLOAD_BYTES,
} from "./constants";
import { getAttachmentKindFromMime, isSupportedMimeForKind } from "./mime";
import type { AttachmentKind, ChatAttachment, UploadErrorCode } from "./types";

export type UploadClientErrorCode =
  | UploadErrorCode
  | "UPLOAD_FAILED"
  | "INVALID_RESPONSE";

export class UploadClientError extends Error {
  constructor(public readonly code: UploadClientErrorCode, message: string) {
    super(message);
    this.name = "UploadClientError";
  }
}

function isChatAttachment(value: unknown): value is ChatAttachment {
  if (!value || typeof value !== "object") {
    return false;
  }

  const record = value as Record<string, unknown>;
  const kind = record.kind;

  return (
    (kind === "image" ||
      kind === "audio" ||
      kind === "pdf" ||
      kind === "text") &&
    typeof record.id === "string" &&
    typeof record.filename === "string" &&
    typeof record.mimeType === "string" &&
    isSupportedMimeForKind(kind, record.mimeType) &&
    typeof record.size === "number" &&
    Number.isFinite(record.size) &&
    typeof record.url === "string" &&
    typeof record.createdAt === "string"
  );
}

function readErrorPayload(payload: unknown): {
  code?: string;
  message?: string;
} {
  if (!payload || typeof payload !== "object") {
    return {};
  }

  const error = (payload as { error?: unknown }).error;
  if (!error || typeof error !== "object") {
    return {};
  }

  const record = error as Record<string, unknown>;
  return {
    code: typeof record.code === "string" ? record.code : undefined,
    message: typeof record.message === "string" ? record.message : undefined,
  };
}

function getClientMaxUploadBytes(kind: AttachmentKind): number {
  switch (kind) {
    case "audio":
      return DEFAULT_MAX_AUDIO_UPLOAD_BYTES;
    case "pdf":
      return DEFAULT_MAX_PDF_UPLOAD_BYTES;
    case "text":
      return DEFAULT_MAX_TEXT_UPLOAD_BYTES;
    default:
      return DEFAULT_MAX_IMAGE_UPLOAD_BYTES;
  }
}

function formatMegabytes(bytes: number): string {
  const megabytes = bytes / (1024 * 1024);
  return `${Number.isInteger(megabytes) ? megabytes : megabytes.toFixed(1)} MB`;
}

export function validateFileForUpload(file: File): string | null {
  if (file.size <= 0) {
    return "The selected file is empty.";
  }

  const kind =
    file.type.length > 0 ? getAttachmentKindFromMime(file.type) : null;

  if (file.type.length > 0 && !kind) {
    return "Only JPEG, PNG, and WebP images, WebM, OGG, or MP4 audio, PDF documents, and plain text (.txt) files are supported.";
  }

  if (kind === "text" && !file.name.toLowerCase().endsWith(".txt")) {
    return "Only .txt text files are supported.";
  }

  if (!kind) {
    // Unknown (empty) MIME type: let the server validate the bytes.
    const fallbackLimit = Math.max(
      DEFAULT_MAX_IMAGE_UPLOAD_BYTES,
      DEFAULT_MAX_AUDIO_UPLOAD_BYTES,
      DEFAULT_MAX_PDF_UPLOAD_BYTES
    );

    return file.size > fallbackLimit
      ? `File must be ${formatMegabytes(fallbackLimit)} or smaller.`
      : null;
  }

  const limit = getClientMaxUploadBytes(kind);
  if (file.size > limit) {
    const label =
      kind === "audio"
        ? "Audio"
        : kind === "pdf"
        ? "PDF"
        : kind === "text"
        ? "Text"
        : "Image";
    return `${label} must be ${formatMegabytes(limit)} or smaller.`;
  }

  return null;
}

export async function uploadAttachment(
  file: File,
  signal?: AbortSignal
): Promise<ChatAttachment> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch("/api/uploads", {
    method: "POST",
    body: formData,
    signal,
  });

  const payload = (await response.json().catch(() => null)) as unknown;

  if (!response.ok) {
    const error = readErrorPayload(payload);
    throw new UploadClientError(
      (error.code as UploadClientErrorCode | undefined) ?? "UPLOAD_FAILED",
      error.message ?? "Failed to upload file."
    );
  }

  const attachment = (payload as { attachment?: unknown } | null)?.attachment;
  if (!isChatAttachment(attachment)) {
    throw new UploadClientError(
      "INVALID_RESPONSE",
      "Upload returned an invalid response."
    );
  }

  return attachment;
}
