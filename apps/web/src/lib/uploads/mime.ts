import {
  FILE_EXTENSION_MIME_TYPES,
  MIME_TYPE_ALIASES,
  SUPPORTED_ATTACHMENT_MIME_TYPES,
  SUPPORTED_AUDIO_MIME_TYPES,
  SUPPORTED_DOCUMENT_MIME_TYPES,
  SUPPORTED_IMAGE_MIME_TYPES,
  SUPPORTED_PDF_MIME_TYPES,
  SUPPORTED_TEXT_MIME_TYPES,
} from "./constants";
import type {
  AttachmentKind,
  SupportedAttachmentMimeType,
  SupportedAudioMimeType,
  SupportedDocumentMimeType,
  SupportedImageMimeType,
  SupportedPdfMimeType,
  SupportedTextMimeType,
} from "./types";

/**
 * Removes optional MIME parameters such as `;codecs=opus` produced by
 * MediaRecorder and normalizes casing. Browser aliases (`audio/x-wav`,
 * `text/x-markdown`) are mapped to their canonical MIME type.
 */
export function normalizeMimeType(value: string): string {
  const base = value.split(";")[0]?.trim().toLowerCase() ?? "";
  return MIME_TYPE_ALIASES[base] ?? base;
}

/**
 * Resolves the MIME type from a file extension. Browsers report an empty or
 * generic MIME type for some text-like files, so the extension is the second
 * signal. The server still validates the bytes.
 */
export function getMimeTypeFromFilename(
  filename: string
): SupportedAttachmentMimeType | null {
  const dot = filename.lastIndexOf(".");
  if (dot <= 0 || dot === filename.length - 1) {
    return null;
  }

  const extension = filename.slice(dot).toLowerCase();
  return FILE_EXTENSION_MIME_TYPES[extension] ?? null;
}

export function getAttachmentKindFromFilename(
  filename: string
): AttachmentKind | null {
  const mimeType = getMimeTypeFromFilename(filename);
  return mimeType ? getAttachmentKindFromMime(mimeType) : null;
}

export function isSupportedImageMimeType(
  value: string
): value is SupportedImageMimeType {
  return SUPPORTED_IMAGE_MIME_TYPES.includes(
    normalizeMimeType(value) as SupportedImageMimeType
  );
}

export function isSupportedAudioMimeType(
  value: string
): value is SupportedAudioMimeType {
  return SUPPORTED_AUDIO_MIME_TYPES.includes(
    normalizeMimeType(value) as SupportedAudioMimeType
  );
}

export function isSupportedPdfMimeType(
  value: string
): value is SupportedPdfMimeType {
  return SUPPORTED_PDF_MIME_TYPES.includes(
    normalizeMimeType(value) as SupportedPdfMimeType
  );
}

export function isSupportedDocumentMimeType(
  value: string
): value is SupportedDocumentMimeType {
  return SUPPORTED_DOCUMENT_MIME_TYPES.includes(
    normalizeMimeType(value) as SupportedDocumentMimeType
  );
}

export function isSupportedTextMimeType(
  value: string
): value is SupportedTextMimeType {
  return SUPPORTED_TEXT_MIME_TYPES.includes(
    normalizeMimeType(value) as SupportedTextMimeType
  );
}

export function getAttachmentKindFromMime(
  value: string
): AttachmentKind | null {
  if (isSupportedImageMimeType(value)) {
    return "image";
  }

  if (isSupportedAudioMimeType(value)) {
    return "audio";
  }

  if (isSupportedPdfMimeType(value)) {
    return "pdf";
  }

  if (isSupportedDocumentMimeType(value)) {
    return "document";
  }

  if (isSupportedTextMimeType(value)) {
    return "text";
  }

  return null;
}

export function isSupportedAttachmentMimeType(
  value: string
): value is SupportedAttachmentMimeType {
  return SUPPORTED_ATTACHMENT_MIME_TYPES.includes(
    normalizeMimeType(value) as SupportedAttachmentMimeType
  );
}

export function isSupportedMimeForKind(
  kind: AttachmentKind,
  value: string
): boolean {
  switch (kind) {
    case "image":
      return isSupportedImageMimeType(value);
    case "audio":
      return isSupportedAudioMimeType(value);
    case "pdf":
      return isSupportedPdfMimeType(value);
    case "document":
      return isSupportedDocumentMimeType(value);
    case "text":
      return isSupportedTextMimeType(value);
  }
}
