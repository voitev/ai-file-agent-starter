import path from "node:path";
import {
  DEFAULT_MAX_AUDIO_UPLOAD_BYTES,
  DEFAULT_MAX_DOCUMENT_UPLOAD_BYTES,
  DEFAULT_MAX_IMAGE_UPLOAD_BYTES,
  DEFAULT_MAX_PDF_UPLOAD_BYTES,
  DEFAULT_MAX_TEXT_UPLOAD_BYTES,
} from "../constants";
import type { AttachmentKind } from "../types";

export function getMaxUploadBytes(kind: AttachmentKind): number {
  switch (kind) {
    case "audio":
      return readLimit(
        process.env.MAX_AUDIO_UPLOAD_BYTES,
        DEFAULT_MAX_AUDIO_UPLOAD_BYTES
      );
    case "pdf":
      return readLimit(
        process.env.MAX_PDF_UPLOAD_BYTES,
        DEFAULT_MAX_PDF_UPLOAD_BYTES
      );
    case "document":
      return readLimit(
        process.env.MAX_DOCUMENT_UPLOAD_BYTES,
        DEFAULT_MAX_DOCUMENT_UPLOAD_BYTES
      );
    case "text":
      return readLimit(
        process.env.MAX_TEXT_UPLOAD_BYTES,
        DEFAULT_MAX_TEXT_UPLOAD_BYTES
      );
    default:
      return readLimit(
        process.env.MAX_IMAGE_UPLOAD_BYTES,
        DEFAULT_MAX_IMAGE_UPLOAD_BYTES
      );
  }
}

function readLimit(raw: string | undefined, fallback: number): number {
  if (!raw) {
    return fallback;
  }

  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function getUploadDir(): string {
  const raw = process.env.UPLOAD_DIR;
  return raw
    ? path.resolve(/*turbopackIgnore: true*/ process.cwd(), raw)
    : path.join(/*turbopackIgnore: true*/ process.cwd(), ".data", "uploads");
}
