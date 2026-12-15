import type { UploadErrorCode } from "../types";
import { StorageError, UploadValidationError } from "./errors";

export function errorResponse(
  status: number,
  code: UploadErrorCode,
  message: string
): Response {
  return Response.json({ error: { code, message } }, { status });
}

export function toErrorResponse(error: unknown): Response {
  if (error instanceof UploadValidationError) {
    const status =
      error.code === "FILE_TOO_LARGE"
        ? 413
        : error.code === "UNSUPPORTED_FILE_TYPE"
        ? 415
        : 400;

    return errorResponse(status, error.code, error.message);
  }

  if (error instanceof StorageError) {
    if (error.code === "INVALID_FILE_ID") {
      return errorResponse(400, "INVALID_FILE_ID", "Invalid file id.");
    }

    console.error("File storage error:", error);
    return errorResponse(
      500,
      "STORAGE_ERROR",
      "Failed to access file storage."
    );
  }

  console.error("Unexpected upload API error:", error);
  return errorResponse(500, "STORAGE_ERROR", "Unexpected server error.");
}
