import { randomUUID } from "node:crypto";
import { BlobNotFoundError, del, get, head, put } from "@vercel/blob";
import type {
  FileStorage,
  StoredFile,
  SupportedAttachmentMimeType,
} from "../types";
import { StorageError } from "./errors";
import { isValidFileId, parseStoredFile } from "./local-storage";

/**
 * Vercel Blob-backed attachment storage for deployments.
 *
 * Mirrors the LocalFileStorage layout inside the blob store:
 * `attachments/<uuid>.bin` holds the binary and `attachments/<uuid>.json`
 * holds the same StoredFile sidecar metadata. Pathnames are built only from
 * the generated UUID, never from the user-supplied filename. Blobs are
 * private; they are only served through `/api/files/[id]`.
 */
export class VercelBlobStorage implements FileStorage {
  private readonly token: string;

  constructor(token: string = process.env.BLOB_READ_WRITE_TOKEN ?? "") {
    this.token = token.trim();
    if (!this.token) {
      throw new StorageError(
        "STORAGE_ERROR",
        "Vercel Blob storage requires BLOB_READ_WRITE_TOKEN to be set"
      );
    }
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
      await put(dataPath, Buffer.from(data), {
        access: "private",
        contentType: mimeType,
        token: this.token,
        addRandomSuffix: false,
        allowOverwrite: false,
      });
      await put(metadataPath, JSON.stringify(metadata), {
        access: "private",
        contentType: "application/json",
        token: this.token,
        addRandomSuffix: false,
        allowOverwrite: false,
      });
      return metadata;
    } catch {
      await Promise.allSettled([
        del(dataPath, { token: this.token }),
        del(metadataPath, { token: this.token }),
      ]);
      throw new StorageError("STORAGE_ERROR", "Failed to save file");
    }
  }

  async read(
    id: string
  ): Promise<{ metadata: StoredFile; data: Uint8Array } | null> {
    const { dataPath, metadataPath } = this.getPaths(id);

    const metadataBytes = await this.readBytes(metadataPath).catch(() => {
      throw new StorageError("STORAGE_ERROR", "Failed to read file metadata");
    });
    if (!metadataBytes) {
      return null;
    }

    let metadata: StoredFile;
    try {
      metadata = parseStoredFile(
        JSON.parse(new TextDecoder().decode(metadataBytes)) as unknown
      );
    } catch {
      throw new StorageError("STORAGE_ERROR", "File metadata is corrupt");
    }

    const data = await this.readBytes(dataPath).catch(() => {
      throw new StorageError("STORAGE_ERROR", "Failed to read file");
    });
    if (!data) {
      return null;
    }

    return { metadata, data };
  }

  async delete(id: string): Promise<boolean> {
    const { dataPath, metadataPath } = this.getPaths(id);

    let existed = false;
    try {
      await head(dataPath, { token: this.token });
      existed = true;
    } catch (error) {
      if (!isBlobNotFoundError(error)) {
        throw new StorageError("STORAGE_ERROR", "Failed to delete file");
      }
    }

    try {
      await del([dataPath, metadataPath], { token: this.token });
    } catch {
      throw new StorageError("STORAGE_ERROR", "Failed to delete file");
    }

    return existed;
  }

  private async readBytes(pathname: string): Promise<Uint8Array | null> {
    const result = await get(pathname, {
      access: "private",
      token: this.token,
    });
    if (!result) {
      return null;
    }
    if (result.statusCode !== 200 || !result.stream) {
      throw new Error(`Unexpected Blob get status ${result.statusCode}`);
    }
    return streamToBytes(result.stream);
  }

  private getPaths(id: string): { dataPath: string; metadataPath: string } {
    if (!isValidFileId(id)) {
      throw new StorageError("INVALID_FILE_ID", "Invalid file id");
    }
    return {
      dataPath: `attachments/${id}.bin`,
      metadataPath: `attachments/${id}.json`,
    };
  }
}

function isBlobNotFoundError(error: unknown): boolean {
  return (
    error instanceof BlobNotFoundError ||
    (typeof error === "object" &&
      error !== null &&
      "name" in error &&
      (error as { name?: unknown }).name === "BlobNotFoundError")
  );
}

async function streamToBytes(
  stream: ReadableStream<Uint8Array>
): Promise<Uint8Array> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    chunks.push(value);
    total += value.byteLength;
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}
