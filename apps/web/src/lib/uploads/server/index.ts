import type { FileStorage } from "../types";
import { LocalFileStorage } from "./local-storage";

let storage: FileStorage | null = null;

/**
 * Returns the configured file storage provider.
 *
 * The default LocalFileStorage writes to `UPLOAD_DIR` (`.data/uploads`) and is
 * intended for local development only: it has no authentication, no retention
 * policy, and is not shared between server instances. Replace this factory with
 * an object-storage adapter for production deployments.
 */
export function getFileStorage(): FileStorage {
  if (!storage) {
    storage = new LocalFileStorage();
  }

  return storage;
}
