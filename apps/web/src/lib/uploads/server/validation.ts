import { TEXT_FILE_EXTENSION_MIME_TYPES } from "../constants";
import { getAttachmentKindFromMime } from "../mime";
import type {
  AttachmentKind,
  SupportedAttachmentMimeType,
  SupportedAudioMimeType,
  SupportedDocumentMimeType,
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
  "Only JPEG, PNG, WebP, GIF, and AVIF images, WebM, OGG, MP4, MP3, and WAV audio, PDF and Word (.docx) documents, and text-like files (.txt, .md, .csv, .json) are supported.";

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

  // "GIF87a" or "GIF89a".
  if (
    data.length >= 6 &&
    data[0] === 0x47 &&
    data[1] === 0x49 &&
    data[2] === 0x46 &&
    data[3] === 0x38 &&
    (data[4] === 0x37 || data[4] === 0x39) &&
    data[5] === 0x61
  ) {
    return "image/gif";
  }

  // ISO base media file format with an AVIF brand. This has to be checked
  // before the audio detector, which accepts any `ftyp` box as audio/mp4.
  if (
    data.length >= 12 &&
    data[4] === 0x66 &&
    data[5] === 0x74 &&
    data[6] === 0x79 &&
    data[7] === 0x70
  ) {
    const brand = String.fromCharCode(data[8], data[9], data[10], data[11]);
    if (brand === "avif" || brand === "avis") {
      return "image/avif";
    }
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

  // RIFF/WAVE container.
  if (
    data.length >= 12 &&
    data[0] === 0x52 &&
    data[1] === 0x49 &&
    data[2] === 0x46 &&
    data[3] === 0x46 &&
    data[8] === 0x57 &&
    data[9] === 0x41 &&
    data[10] === 0x56 &&
    data[11] === 0x45
  ) {
    return "audio/wav";
  }

  if (isMp3Header(data)) {
    return "audio/mpeg";
  }

  return null;
}

/**
 * MP3 detection: an ID3v2 tag, or an MPEG audio frame header. The frame sync
 * alone is too weak, so the version, layer, and bitrate fields are checked too.
 */
function isMp3Header(data: Uint8Array): boolean {
  if (
    data.length >= 10 &&
    data[0] === 0x49 &&
    data[1] === 0x44 &&
    data[2] === 0x33
  ) {
    return true;
  }

  if (data.length < 4 || data[0] !== 0xff || (data[1] & 0xe0) !== 0xe0) {
    return false;
  }

  const version = (data[1] >> 3) & 0x03;
  const layer = (data[1] >> 1) & 0x03;
  const bitrate = (data[2] >> 4) & 0x0f;

  return (
    version !== 0x01 && layer !== 0x00 && bitrate !== 0x00 && bitrate !== 0x0f
  );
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

/**
 * Searches for an ASCII needle in the payload by scanning offsets of its
 * first byte, so the common case stays cheap on large uploads.
 */
function containsAscii(data: Uint8Array, needle: string): boolean {
  const firstByte = needle.charCodeAt(0);
  let offset = data.indexOf(firstByte);

  while (offset !== -1 && offset + needle.length <= data.length) {
    let matches = true;
    for (let index = 1; index < needle.length; index += 1) {
      if (data[offset + index] !== needle.charCodeAt(index)) {
        matches = false;
        break;
      }
    }
    if (matches) {
      return true;
    }
    offset = data.indexOf(firstByte, offset + 1);
  }

  return false;
}

export function detectDocumentMimeType(
  data: Uint8Array
): SupportedDocumentMimeType | null {
  // A DOCX file is a ZIP package: the `PK\x03\x04` local header also matches
  // XLSX, PPTX, and plain ZIP archives. Require the main Word part entry
  // name, which ZIP stores in plain text in its headers, so a renamed
  // spreadsheet or archive is not accepted as a Word document.
  if (
    data.length < 4 ||
    data[0] !== 0x50 ||
    data[1] !== 0x4b ||
    data[2] !== 0x03 ||
    data[3] !== 0x04 ||
    !containsAscii(data, "word/document.xml")
  ) {
    return null;
  }

  return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
}

export function detectAttachmentMimeType(
  data: Uint8Array,
  filename: string
): SupportedAttachmentMimeType | null {
  return (
    detectImageMimeType(data) ??
    detectAudioMimeType(data) ??
    detectPdfMimeType(data) ??
    detectDocumentMimeType(data) ??
    detectTextMimeType(data, filename)
  );
}

/**
 * Text-like files have no magic bytes. The extension and UTF-8 validity are the
 * only signals available, so a `.txt`, `.md`, `.csv`, or `.json` file is
 * accepted only when its bytes are valid UTF-8 and contain no NUL characters
 * (a common binary marker). The MIME type is chosen by the extension.
 */
export function detectTextMimeType(
  data: Uint8Array,
  filename: string
): SupportedTextMimeType | null {
  const lower = filename.toLowerCase();
  const dot = lower.lastIndexOf(".");
  if (dot <= 0 || dot === lower.length - 1) {
    return null;
  }

  const mimeType = TEXT_FILE_EXTENSION_MIME_TYPES[lower.slice(dot)];
  if (!mimeType) {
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

  return mimeType;
}

const MIME_EXTENSIONS: Record<SupportedAttachmentMimeType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
  "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    "docx",
  "text/plain": "txt",
  "text/markdown": "md",
  "text/csv": "csv",
  "application/json": "json",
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
      : kind === "document"
      ? "document"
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
    maxBytesByKind.document,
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

  const kind = getAttachmentKindFromMime(mimeType);
  if (!kind) {
    throw new UploadValidationError(
      "UNSUPPORTED_FILE_TYPE",
      UNSUPPORTED_FILE_MESSAGE
    );
  }

  const limit = maxBytesByKind[kind];

  if (data.byteLength > limit) {
    const label =
      kind === "audio"
        ? "Audio"
        : kind === "pdf"
        ? "PDF"
        : kind === "document"
        ? "Document"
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
