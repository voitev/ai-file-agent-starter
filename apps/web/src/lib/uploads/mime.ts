import {
  SUPPORTED_ATTACHMENT_MIME_TYPES,
  SUPPORTED_AUDIO_MIME_TYPES,
  SUPPORTED_IMAGE_MIME_TYPES,
  SUPPORTED_PDF_MIME_TYPES,
  SUPPORTED_TEXT_MIME_TYPES,
} from "./constants";
import type {
  AttachmentKind,
  SupportedAttachmentMimeType,
  SupportedAudioMimeType,
  SupportedImageMimeType,
  SupportedPdfMimeType,
  SupportedTextMimeType,
} from "./types";

/**
 * Removes optional MIME parameters such as `;codecs=opus` produced by
 * MediaRecorder and normalizes casing.
 */
export function normalizeMimeType(value: string): string {
  return value.split(";")[0]?.trim().toLowerCase() ?? "";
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
    case "text":
      return isSupportedTextMimeType(value);
  }
}
