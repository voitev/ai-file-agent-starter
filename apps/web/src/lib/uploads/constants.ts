import type {
  AttachmentKind,
  SupportedAttachmentMimeType,
  SupportedAudioMimeType,
  SupportedImageMimeType,
  SupportedPdfMimeType,
  SupportedTextMimeType,
} from "./types";

export const SUPPORTED_IMAGE_MIME_TYPES: readonly SupportedImageMimeType[] = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

export const SUPPORTED_AUDIO_MIME_TYPES: readonly SupportedAudioMimeType[] = [
  "audio/webm",
  "audio/ogg",
  "audio/mp4",
];

export const SUPPORTED_PDF_MIME_TYPES: readonly SupportedPdfMimeType[] = [
  "application/pdf",
];

export const SUPPORTED_TEXT_MIME_TYPES: readonly SupportedTextMimeType[] = [
  "text/plain",
];

export const SUPPORTED_ATTACHMENT_MIME_TYPES: readonly SupportedAttachmentMimeType[] =
  [
    ...SUPPORTED_IMAGE_MIME_TYPES,
    ...SUPPORTED_AUDIO_MIME_TYPES,
    ...SUPPORTED_PDF_MIME_TYPES,
    ...SUPPORTED_TEXT_MIME_TYPES,
  ];

export const DEFAULT_MAX_IMAGE_UPLOAD_BYTES = 10 * 1024 * 1024;

export const DEFAULT_MAX_AUDIO_UPLOAD_BYTES = 10 * 1024 * 1024;

export const DEFAULT_MAX_PDF_UPLOAD_BYTES = 25 * 1024 * 1024;

export const DEFAULT_MAX_TEXT_UPLOAD_BYTES = 1 * 1024 * 1024;

export const MAX_AUDIO_DURATION_MS = 2 * 60 * 1000;

export const MAX_ATTACHMENTS_PER_MESSAGE = 4;

export const ATTACHMENT_REFERENCE_START = "[[CHAT_ATTACHMENTS]]";
export const ATTACHMENT_REFERENCE_END = "[[/CHAT_ATTACHMENTS]]";

export const IMAGE_ATTACHMENT_REFERENCE_HINT =
  "Use the fetch_image tool with fetchUrl to view the attached image.";

export const AUDIO_ATTACHMENT_REFERENCE_HINT =
  "Use the fetch_audio tool with fetchUrl to listen to the attached audio.";

export const PDF_ATTACHMENT_REFERENCE_HINT =
  "The attachment is a PDF. If a PDF-reading tool is available (for example fetch_pdf), use it with fetchUrl to read the document before answering. If no such tool exists, tell the user that the PDF cannot be read.";

export const TEXT_ATTACHMENT_REFERENCE_HINT =
  "The attachment is a plain text file. If a text-reading tool is available (for example fetch_text), use it with fetchUrl to read the file contents before answering. If no such tool exists, tell the user that the text file cannot be read.";

export const ATTACHMENT_REFERENCE_HINTS: Record<AttachmentKind, string> = {
  image: IMAGE_ATTACHMENT_REFERENCE_HINT,
  audio: AUDIO_ATTACHMENT_REFERENCE_HINT,
  pdf: PDF_ATTACHMENT_REFERENCE_HINT,
  text: TEXT_ATTACHMENT_REFERENCE_HINT,
};
