import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { isSupportedAttachmentMimeType } from "../mime";
import type {
  FileStorage,
  StoredFile,
  SupportedAttachmentMimeType,
} from "../types";
import { getUploadDir } from "./config";
import { StorageError } from "./errors";

const FILE_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidFileId(id: string): boolean {
  return FILE_ID_PATTERN.test(id);
}

function isEnoent(error: unknown): boolean {
  return (
    !!error &&
    typeof error === "object" &&
    "code" in error &&
    (error as { code?: unknown }).code === "ENOENT"
  );
}

export function parseStoredFile(value: unknown): StoredFile {
  if (!value || typeof value !== "object") {
    throw new Error("Invalid metadata object");
  }

  const record = value as Record<string, unknown>;
  const id = record.id;
  const filename = record.filename;
  const mimeType = record.mimeType;
  const size = record.size;
  const createdAt = record.createdAt;
  const ownerEmail = record.ownerEmail;

  if (
    typeof id !== "string" ||
    !isValidFileId(id) ||
    typeof filename !== "string" ||
    filename.length === 0 ||
    typeof mimeType !== "string" ||
    !isSupportedAttachmentMimeType(mimeType) ||
    typeof size !== "number" ||
    !Number.isFinite(size) ||
    size < 0 ||
    typeof createdAt !== "string" ||
    (ownerEmail !== undefined &&
      (typeof ownerEmail !== "string" || ownerEmail.length === 0))
  ) {
    throw new Error("Invalid metadata fields");
  }

  return {
    id,
    filename,
    mimeType: mimeType as SupportedAttachmentMimeType,
    size,
    createdAt,
    ...(ownerEmail ? { ownerEmail } : {}),
  };
}

/**
 * Filesystem-backed attachment storage for local development.
 *
 * Files are written as `<uuid>.bin` plus a `<uuid>.json` metadata file under
 * `UPLOAD_DIR` (default `.data/uploads`), outside `public/`. This adapter does
 * not provide authentication, quotas, retention, or cross-instance sharing.
 */
export class LocalFileStorage implements FileStorage {
  private readonly rootDir: string;

  constructor(rootDir: string = getUploadDir()) {
    this.rootDir = path.resolve(rootDir);
    this.assertOutsidePublicDir(this.rootDir);
  }

  async save({
    data,
    filename,
    mimeType,
    ownerEmail,
  }: {
    data: Uint8Array;
    filename: string;
    mimeType: SupportedAttachmentMimeType;
    ownerEmail?: string;
  }): Promise<StoredFile> {
    await mkdir(this.rootDir, { recursive: true });

    const id = randomUUID();
    const { dataPath, metadataPath } = this.getPaths(id);
    const metadata: StoredFile = {
      id,
      filename,
      mimeType,
      size: data.byteLength,
      createdAt: new Date().toISOString(),
      ...(ownerEmail ? { ownerEmail } : {}),
    };

    try {
      await writeFile(dataPath, data, { flag: "wx" });
      await writeFile(metadataPath, JSON.stringify(metadata), {
        encoding: "utf8",
        flag: "wx",
      });
      return metadata;
    } catch {
      await Promise.allSettled([unlink(dataPath), unlink(metadataPath)]);
      throw new StorageError("STORAGE_ERROR", "Failed to save file");
    }
  }

  async read(
    id: string
  ): Promise<{ metadata: StoredFile; data: Uint8Array } | null> {
    const { dataPath, metadataPath } = this.getPaths(id);

    let rawMetadata: string;
    try {
      rawMetadata = await readFile(metadataPath, "utf8");
    } catch (error) {
      if (isEnoent(error)) {
        return null;
      }
      throw new StorageError("STORAGE_ERROR", "Failed to read file metadata");
    }

    let metadata: StoredFile;
    try {
      metadata = parseStoredFile(JSON.parse(rawMetadata) as unknown);
    } catch {
      throw new StorageError("STORAGE_ERROR", "File metadata is corrupt");
    }

    let data: Buffer;
    try {
      data = await readFile(dataPath);
    } catch (error) {
      if (isEnoent(error)) {
        return null;
      }
      throw new StorageError("STORAGE_ERROR", "Failed to read file");
    }

    return { metadata, data: new Uint8Array(data) };
  }

  async delete(id: string): Promise<boolean> {
    const { dataPath, metadataPath } = this.getPaths(id);
    let deleted = false;

    try {
      await unlink(dataPath);
      deleted = true;
    } catch (error) {
      if (!isEnoent(error)) {
        throw new StorageError("STORAGE_ERROR", "Failed to delete file");
      }
    }

    try {
      await unlink(metadataPath);
    } catch (error) {
      if (!isEnoent(error)) {
        throw new StorageError(
          "STORAGE_ERROR",
          "Failed to delete file metadata"
        );
      }
    }

    return deleted;
  }

  private getPaths(id: string): { dataPath: string; metadataPath: string } {
    if (!isValidFileId(id)) {
      throw new StorageError("INVALID_FILE_ID", "Invalid file id");
    }

    const dataPath = path.resolve(this.rootDir, `${id}.bin`);
    const metadataPath = path.resolve(this.rootDir, `${id}.json`);

    this.assertInsideRoot(dataPath);
    this.assertInsideRoot(metadataPath);

    return { dataPath, metadataPath };
  }

  private assertInsideRoot(target: string): void {
    const relative = path.relative(this.rootDir, target);
    if (relative.startsWith("..") || path.isAbsolute(relative)) {
      throw new StorageError("INVALID_FILE_ID", "Invalid storage path");
    }
  }

  private assertOutsidePublicDir(rootDir: string): void {
    const publicDir = path.resolve(
      /*turbopackIgnore: true*/ process.cwd(),
      "public"
    );
    const relative = path.relative(publicDir, rootDir);

    if (
      relative === "" ||
      (!relative.startsWith("..") && !path.isAbsolute(relative))
    ) {
      throw new Error("Upload directory must not be inside public/.");
    }
  }
}
