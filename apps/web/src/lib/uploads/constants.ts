import type {
  AttachmentKind,
  SupportedAttachmentMimeType,
  SupportedAudioMimeType,
  SupportedDocumentMimeType,
  SupportedImageMimeType,
  SupportedPdfMimeType,
  SupportedTextMimeType,
} from "./types";

export const SUPPORTED_IMAGE_MIME_TYPES: readonly SupportedImageMimeType[] = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
];

export const SUPPORTED_AUDIO_MIME_TYPES: readonly SupportedAudioMimeType[] = [
  "audio/webm",
  "audio/ogg",
  "audio/mp4",
  "audio/mpeg",
  "audio/wav",
];

export const SUPPORTED_PDF_MIME_TYPES: readonly SupportedPdfMimeType[] = [
  "application/pdf",
];

export const SUPPORTED_DOCUMENT_MIME_TYPES: readonly SupportedDocumentMimeType[] =
  ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"];

export const SUPPORTED_TEXT_MIME_TYPES: readonly SupportedTextMimeType[] = [
  "text/plain",
  "text/markdown",
  "text/csv",
  "application/json",
];

/**
 * File extensions accepted for each text-like MIME type. The bytes decide the
 * actual type on the server; the extension only selects the MIME label.
 */
export const TEXT_FILE_EXTENSION_MIME_TYPES: Readonly<
  Record<string, SupportedTextMimeType>
> = {
  ".txt": "text/plain",
  ".md": "text/markdown",
  ".csv": "text/csv",
  ".json": "application/json",
};

/**
 * Every supported extension mapped to its canonical MIME type. Used as a
 * fallback when the browser reports an empty or generic MIME type.
 */
export const FILE_EXTENSION_MIME_TYPES: Readonly<
  Record<string, SupportedAttachmentMimeType>
> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".webm": "audio/webm",
  ".ogg": "audio/ogg",
  ".m4a": "audio/mp4",
  ".mp4": "audio/mp4",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".pdf": "application/pdf",
  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ...TEXT_FILE_EXTENSION_MIME_TYPES,
};

/**
 * Browser MIME aliases for the supported types. Browsers and operating systems
 * report some types differently (`audio/x-wav`, `text/x-markdown`), so they are
 * normalized before validation.
 */
export const MIME_TYPE_ALIASES: Readonly<
  Record<string, SupportedAttachmentMimeType>
> = {
  "audio/x-wav": "audio/wav",
  "audio/wave": "audio/wav",
  "audio/vnd.wave": "audio/wav",
  "text/x-markdown": "text/markdown",
  "text/x-csv": "text/csv",
  "application/x-json": "application/json",
};

export const SUPPORTED_ATTACHMENT_MIME_TYPES: readonly SupportedAttachmentMimeType[] =
  [
    ...SUPPORTED_IMAGE_MIME_TYPES,
    ...SUPPORTED_AUDIO_MIME_TYPES,
    ...SUPPORTED_PDF_MIME_TYPES,
    ...SUPPORTED_DOCUMENT_MIME_TYPES,
    ...SUPPORTED_TEXT_MIME_TYPES,
  ];

export const DEFAULT_MAX_IMAGE_UPLOAD_BYTES = 10 * 1024 * 1024;

export const DEFAULT_MAX_AUDIO_UPLOAD_BYTES = 10 * 1024 * 1024;

export const DEFAULT_MAX_PDF_UPLOAD_BYTES = 25 * 1024 * 1024;

export const DEFAULT_MAX_DOCUMENT_UPLOAD_BYTES = 25 * 1024 * 1024;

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

export const DOCUMENT_ATTACHMENT_REFERENCE_HINT =
  "The attachment is a Word document (.docx). If a document-reading tool is available (for example fetch_docx), use it with fetchUrl to read the document before answering. If no such tool exists, tell the user that the Word document cannot be read.";

export const TEXT_ATTACHMENT_REFERENCE_HINT =
  "The attachment is a text-like file (for example .txt, .md, .csv, or .json). If a text-reading tool is available (for example fetch_text), use it with fetchUrl to read the file contents before answering. If no such tool exists, tell the user that the text file cannot be read.";

export const ATTACHMENT_REFERENCE_HINTS: Record<AttachmentKind, string> = {
  image: IMAGE_ATTACHMENT_REFERENCE_HINT,
  audio: AUDIO_ATTACHMENT_REFERENCE_HINT,
  pdf: PDF_ATTACHMENT_REFERENCE_HINT,
  document: DOCUMENT_ATTACHMENT_REFERENCE_HINT,
  text: TEXT_ATTACHMENT_REFERENCE_HINT,
};
