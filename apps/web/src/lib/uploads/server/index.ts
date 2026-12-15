import type { FileStorage } from "../types";
import { LocalFileStorage } from "./local-storage";
import { VercelBlobStorage } from "./vercel-blob-storage";

let storage: FileStorage | null = null;

/**
 * Returns the configured file storage provider, selected by
 * `STORAGE_DRIVER`:
 *
 * - `local` (the default when unset): LocalFileStorage writes to
 *   `UPLOAD_DIR` (`.data/uploads`). Intended for local development only:
 *   it has no authentication, no retention policy, and is not shared
 *   between server instances.
 * - `vercel-blob`: VercelBlobStorage in a private Blob store. Requires
 *   `BLOB_READ_WRITE_TOKEN`; without it this throws instead of silently
 *   falling back to local storage.
 */
export function getFileStorage(): FileStorage {
  if (storage) {
    return storage;
  }

  const driver = process.env.STORAGE_DRIVER?.trim().toLowerCase();

  if (!driver || driver === "local") {
    storage = new LocalFileStorage();
    return storage;
  }

  if (driver === "vercel-blob") {
    if (!process.env.BLOB_READ_WRITE_TOKEN?.trim()) {
      throw new Error(
        "STORAGE_DRIVER=vercel-blob requires BLOB_READ_WRITE_TOKEN to be set. " +
          "Refusing to fall back to local storage."
      );
    }
    storage = new VercelBlobStorage();
    return storage;
  }

  throw new Error(
    `Unsupported STORAGE_DRIVER "${process.env.STORAGE_DRIVER}". ` +
      'Expected "local" or "vercel-blob".'
  );
}
