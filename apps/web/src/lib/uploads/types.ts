export type SupportedImageMimeType =
  | "image/jpeg"
  | "image/png"
  | "image/webp"
  | "image/gif"
  | "image/avif";

export type SupportedAudioMimeType =
  | "audio/webm"
  | "audio/ogg"
  | "audio/mp4"
  | "audio/mpeg"
  | "audio/wav";

export type SupportedPdfMimeType = "application/pdf";

export type SupportedDocumentMimeType =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export type SupportedTextMimeType =
  | "text/plain"
  | "text/markdown"
  | "text/csv"
  | "application/json";

export type SupportedAttachmentMimeType =
  | SupportedImageMimeType
  | SupportedAudioMimeType
  | SupportedPdfMimeType
  | SupportedDocumentMimeType
  | SupportedTextMimeType;

export type AttachmentKind = "image" | "audio" | "pdf" | "document" | "text";

/**
 * Attachment metadata returned by the upload API. It never contains binary data.
 */
export interface ChatAttachment {
  id: string;
  kind: AttachmentKind;
  filename: string;
  mimeType: SupportedAttachmentMimeType;
  size: number;
  /**
   * Relative URL served by the chat app, e.g. `/api/files/<id>`.
   */
  url: string;
  createdAt: string;
}

/**
 * Attachment reference sent to LangGraph. `fetchUrl` is an absolute URL that a
 * local agent tool can fetch.
 */
export interface ChatAttachmentReference extends ChatAttachment {
  fetchUrl: string;
}

export interface StoredFile {
  id: string;
  filename: string;
  mimeType: SupportedAttachmentMimeType;
  size: number;
  createdAt: string;
  /** Email of the authenticated user who uploaded the file (stage 5 ownership). */
  ownerEmail?: string;
}

export interface FileStorage {
  save(input: {
    data: Uint8Array;
    filename: string;
    mimeType: SupportedAttachmentMimeType;
    ownerEmail?: string;
  }): Promise<StoredFile>;

  read(id: string): Promise<{
    metadata: StoredFile;
    data: Uint8Array;
  } | null>;

  delete(id: string): Promise<boolean>;
}

export type UploadErrorCode =
  | "INVALID_REQUEST"
  | "INVALID_FILE"
  | "UNSUPPORTED_FILE_TYPE"
  | "FILE_TOO_LARGE"
  | "INVALID_FILE_ID"
  | "NOT_FOUND"
  | "UNAUTHORIZED"
  | "STORAGE_ERROR";

export interface UploadErrorBody {
  error: {
    code: UploadErrorCode;
    message: string;
  };
}
