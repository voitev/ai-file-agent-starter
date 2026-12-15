import {
  DEFAULT_MAX_AUDIO_UPLOAD_BYTES,
  DEFAULT_MAX_DOCUMENT_UPLOAD_BYTES,
  DEFAULT_MAX_IMAGE_UPLOAD_BYTES,
  DEFAULT_MAX_PDF_UPLOAD_BYTES,
  DEFAULT_MAX_TEXT_UPLOAD_BYTES,
} from "./constants";
import {
  getAttachmentKindFromFilename,
  getAttachmentKindFromMime,
  isSupportedMimeForKind,
  normalizeMimeType,
} from "./mime";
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
      kind === "document" ||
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
    case "document":
      return DEFAULT_MAX_DOCUMENT_UPLOAD_BYTES;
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

const UNSUPPORTED_FILE_MESSAGE =
  "Only JPEG, PNG, WebP, GIF, and AVIF images, WebM, OGG, MP4, MP3, and WAV audio, PDF and Word (.docx) documents, and text-like files (.txt, .md, .csv, .json) are supported.";

function getClientFallbackMaxUploadBytes(): number {
  return Math.max(
    DEFAULT_MAX_IMAGE_UPLOAD_BYTES,
    DEFAULT_MAX_AUDIO_UPLOAD_BYTES,
    DEFAULT_MAX_PDF_UPLOAD_BYTES,
    DEFAULT_MAX_DOCUMENT_UPLOAD_BYTES,
    DEFAULT_MAX_TEXT_UPLOAD_BYTES
  );
}

function kindLabel(kind: AttachmentKind): string {
  switch (kind) {
    case "audio":
      return "Audio";
    case "pdf":
      return "PDF";
    case "document":
      return "Document";
    case "text":
      return "Text";
    default:
      return "Image";
  }
}

export function validateFileForUpload(file: File): string | null {
  if (file.size <= 0) {
    return "The selected file is empty.";
  }

  const mimeType = normalizeMimeType(file.type);
  const kindFromMime = mimeType ? getAttachmentKindFromMime(mimeType) : null;
  const kindFromFilename = getAttachmentKindFromFilename(file.name);
  const isGenericMimeType =
    mimeType.length === 0 || mimeType === "application/octet-stream";

  // A browser-reported MIME type that is neither supported nor generic is a
  // hard client-side rejection. Otherwise the extension is the fallback: the
  // server still validates the bytes, so a renamed file is rejected there.
  if (!kindFromMime && !kindFromFilename && !isGenericMimeType) {
    return UNSUPPORTED_FILE_MESSAGE;
  }

  const kind = kindFromMime ?? kindFromFilename;
  const limit = kind
    ? getClientMaxUploadBytes(kind)
    : getClientFallbackMaxUploadBytes();

  if (file.size > limit) {
    const label = kind ? kindLabel(kind) : "File";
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
