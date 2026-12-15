import { getAttachmentKindFromMime } from "../mime";
import type {
  AttachmentKind,
  SupportedAttachmentMimeType,
  SupportedAudioMimeType,
  SupportedImageMimeType,
  SupportedPdfMimeType,
  SupportedTextMimeType,
} from "../types";
import { UploadValidationError } from "./errors";

export interface ValidatedAttachment {
  kind: AttachmentKind;
  data: Uint8Array;
  filename: string;
  mimeType: SupportedAttachmentMimeType;
  size: number;
}

const UNSUPPORTED_FILE_MESSAGE =
  "Only JPEG, PNG, and WebP images, WebM, OGG, or MP4 audio, PDF documents, and plain text (.txt) files are supported.";

export function detectImageMimeType(
  data: Uint8Array
): SupportedImageMimeType | null {
  if (
    data.length >= 3 &&
    data[0] === 0xff &&
    data[1] === 0xd8 &&
    data[2] === 0xff
  ) {
    return "image/jpeg";
  }

  if (
    data.length >= 8 &&
    data[0] === 0x89 &&
    data[1] === 0x50 &&
    data[2] === 0x4e &&
    data[3] === 0x47 &&
    data[4] === 0x0d &&
    data[5] === 0x0a &&
    data[6] === 0x1a &&
    data[7] === 0x0a
  ) {
    return "image/png";
  }

  if (
    data.length >= 12 &&
    data[0] === 0x52 &&
    data[1] === 0x49 &&
    data[2] === 0x46 &&
    data[3] === 0x46 &&
    data[8] === 0x57 &&
    data[9] === 0x45 &&
    data[10] === 0x42 &&
    data[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

export function detectAudioMimeType(
  data: Uint8Array
): SupportedAudioMimeType | null {
  // EBML header used by WebM.
  if (
    data.length >= 4 &&
    data[0] === 0x1a &&
    data[1] === 0x45 &&
    data[2] === 0xdf &&
    data[3] === 0xa3
  ) {
    return "audio/webm";
  }

  // "OggS" capture pattern.
  if (
    data.length >= 4 &&
    data[0] === 0x4f &&
    data[1] === 0x67 &&
    data[2] === 0x67 &&
    data[3] === 0x53
  ) {
    return "audio/ogg";
  }

  // ISO base media file format: "ftyp" box at offset 4. This accepts audio-only
  // MP4 (Safari MediaRecorder) but cannot tell it apart from video MP4.
  if (
    data.length >= 12 &&
    data[4] === 0x66 &&
    data[5] === 0x74 &&
    data[6] === 0x79 &&
    data[7] === 0x70
  ) {
    return "audio/mp4";
  }

  return null;
}

export function detectPdfMimeType(
  data: Uint8Array
): SupportedPdfMimeType | null {
  // PDF header is "%PDF-". The spec allows it anywhere in the first 1024 bytes.
  const signature = [0x25, 0x50, 0x44, 0x46, 0x2d];
  const lastOffset = Math.min(data.length - signature.length, 1023);

  for (let offset = 0; offset <= lastOffset; offset += 1) {
    if (signature.every((byte, index) => data[offset + index] === byte)) {
      return "application/pdf";
    }
  }

  return null;
}

export function detectAttachmentMimeType(
  data: Uint8Array,
  filename: string
): SupportedAttachmentMimeType | null {
  return (
    detectImageMimeType(data) ??
    detectAudioMimeType(data) ??
    detectPdfMimeType(data) ??
    detectTextMimeType(data, filename)
  );
}

/**
 * Plain text has no magic bytes. The extension and UTF-8 validity are the only
 * signals available, so a `.txt` file is accepted only when its bytes are valid
 * UTF-8 and contain no NUL characters (a common binary marker).
 */
export function detectTextMimeType(
  data: Uint8Array,
  filename: string
): SupportedTextMimeType | null {
  if (!filename.toLowerCase().endsWith(".txt")) {
    return null;
  }

  if (data.includes(0)) {
    return null;
  }

  try {
    new TextDecoder("utf-8", { fatal: true }).decode(data);
  } catch {
    return null;
  }

  return "text/plain";
}

const MIME_EXTENSIONS: Record<SupportedAttachmentMimeType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
  "application/pdf": "pdf",
  "text/plain": "txt",
};

export function sanitizeFilename(
  filename: string,
  mimeType: SupportedAttachmentMimeType
): string {
  const base = filename.split(/[\\/]/).pop() ?? "";
  const withoutControl = Array.from(base)
    .filter((character) => {
      const code = character.charCodeAt(0);
      return code >= 0x20 && code !== 0x7f;
    })
    .join("")
    .trim()
    .slice(0, 200);

  if (withoutControl.length > 0) {
    return withoutControl;
  }

  const kind = getAttachmentKindFromMime(mimeType);
  const prefix =
    kind === "audio"
      ? "audio"
      : kind === "pdf"
      ? "pdf"
      : kind === "text"
      ? "text"
      : "image";
  return `${prefix}.${MIME_EXTENSIONS[mimeType]}`;
}

export async function validateAttachmentFile(
  file: File,
  maxBytesByKind: Record<AttachmentKind, number>
): Promise<ValidatedAttachment> {
  if (file.size === 0) {
    throw new UploadValidationError("INVALID_FILE", "The file is empty.");
  }

  const hardLimit = Math.max(
    maxBytesByKind.image,
    maxBytesByKind.audio,
    maxBytesByKind.pdf,
    maxBytesByKind.text
  );
  if (file.size > hardLimit) {
    throw new UploadValidationError(
      "FILE_TOO_LARGE",
      `File must be ${formatMegabytes(hardLimit)} or smaller.`
    );
  }

  const data = new Uint8Array(await file.arrayBuffer());

  if (data.byteLength === 0) {
    throw new UploadValidationError("INVALID_FILE", "The file is empty.");
  }

  if (data.byteLength > hardLimit) {
    throw new UploadValidationError(
      "FILE_TOO_LARGE",
      `File must be ${formatMegabytes(hardLimit)} or smaller.`
    );
  }

  const mimeType = detectAttachmentMimeType(data, file.name);
  if (!mimeType) {
    throw new UploadValidationError(
      "UNSUPPORTED_FILE_TYPE",
      UNSUPPORTED_FILE_MESSAGE
    );
  }

  const kind: AttachmentKind =
    mimeType === "application/pdf"
      ? "pdf"
      : mimeType === "text/plain"
      ? "text"
      : mimeType.startsWith("audio/")
      ? "audio"
      : "image";
  const limit = maxBytesByKind[kind];

  if (data.byteLength > limit) {
    const label =
      kind === "audio"
        ? "Audio"
        : kind === "pdf"
        ? "PDF"
        : kind === "text"
        ? "Text"
        : "Image";
    throw new UploadValidationError(
      "FILE_TOO_LARGE",
      `${label} must be ${formatMegabytes(limit)} or smaller.`
    );
  }

  return {
    kind,
    data,
    filename: sanitizeFilename(file.name, mimeType),
    mimeType,
    size: data.byteLength,
  };
}

function formatMegabytes(bytes: number): string {
  const megabytes = bytes / (1024 * 1024);
  return `${Number.isInteger(megabytes) ? megabytes : megabytes.toFixed(1)} MB`;
}
