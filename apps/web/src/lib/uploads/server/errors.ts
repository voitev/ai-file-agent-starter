export type UploadValidationErrorCode =
  | "INVALID_REQUEST"
  | "INVALID_FILE"
  | "UNSUPPORTED_FILE_TYPE"
  | "FILE_TOO_LARGE";

export type StorageErrorCode = "INVALID_FILE_ID" | "STORAGE_ERROR";

export class UploadValidationError extends Error {
  constructor(
    public readonly code: UploadValidationErrorCode,
    message: string
  ) {
    super(message);
    this.name = "UploadValidationError";
  }
}

export class StorageError extends Error {
  constructor(public readonly code: StorageErrorCode, message: string) {
    super(message);
    this.name = "StorageError";
  }
}
