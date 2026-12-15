import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LocalFileStorage } from "./local-storage";
import { VercelBlobStorage } from "./vercel-blob-storage";

const store = vi.hoisted(
  () => new Map<string, { body: unknown; contentType?: string }>()
);
const blobMock = vi.hoisted(() => ({
  put: vi.fn(),
  get: vi.fn(),
  head: vi.fn(),
  del: vi.fn(),
}));

vi.mock("@vercel/blob", () => {
  class BlobNotFoundError extends Error {
    constructor() {
      super("Blob not found");
      this.name = "BlobNotFoundError";
    }
  }

  function toBytes(body: unknown): Uint8Array {
    if (typeof body === "string") {
      return new TextEncoder().encode(body);
    }
    if (Buffer.isBuffer(body)) {
      return new Uint8Array(body);
    }
    throw new Error("Unsupported mock blob body");
  }

  function streamFrom(bytes: Uint8Array): ReadableStream<Uint8Array> {
    return new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes);
        controller.close();
      },
    });
  }

  blobMock.put.mockImplementation(
    async (
      pathname: string,
      body: unknown,
      options?: { contentType?: string }
    ) => {
      store.set(pathname, { body, contentType: options?.contentType });
      return {
        pathname,
        url: `https://store.example/${pathname}`,
        downloadUrl: `https://store.example/${pathname}?download=1`,
        contentType: options?.contentType ?? "application/octet-stream",
        contentDisposition: "inline",
      };
    }
  );

  blobMock.get.mockImplementation(async (pathname: string) => {
    const entry = store.get(pathname);
    if (!entry) {
      return null;
    }
    const bytes = toBytes(entry.body);
    return {
      statusCode: 200,
      stream: streamFrom(bytes),
      headers: new Headers(),
      blob: {
        url: `https://store.example/${pathname}`,
        downloadUrl: `https://store.example/${pathname}?download=1`,
        pathname,
        contentDisposition: "inline",
        cacheControl: "",
        uploadedAt: new Date(),
        etag: '"test"',
        contentType: entry.contentType ?? "application/octet-stream",
        size: bytes.byteLength,
      },
    };
  });

  blobMock.head.mockImplementation(async (pathname: string) => {
    if (!store.has(pathname)) {
      throw new BlobNotFoundError();
    }
    return {
      url: `https://store.example/${pathname}`,
      downloadUrl: `https://store.example/${pathname}?download=1`,
      pathname,
      contentType: store.get(pathname)?.contentType ?? "",
      contentDisposition: "inline",
      cacheControl: "",
      uploadedAt: new Date(),
      etag: '"test"',
      size: 1,
    };
  });

  blobMock.del.mockImplementation(async (urlOrPathname: string | string[]) => {
    const pathnames = Array.isArray(urlOrPathname)
      ? urlOrPathname
      : [urlOrPathname];
    for (const pathname of pathnames) {
      store.delete(pathname);
    }
  });

  return {
    put: blobMock.put,
    get: blobMock.get,
    head: blobMock.head,
    del: blobMock.del,
    BlobNotFoundError,
  };
});

const PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

describe("VercelBlobStorage", () => {
  beforeEach(() => {
    store.clear();
    blobMock.put.mockClear();
    blobMock.get.mockClear();
    blobMock.head.mockClear();
    blobMock.del.mockClear();
  });

  it("roundtrips save/read/delete with private blobs and ownerEmail", async () => {
    const storage = new VercelBlobStorage("test-token");

    const stored = await storage.save({
      data: PNG_BYTES,
      filename: "photo.png",
      mimeType: "image/png",
      ownerEmail: "owner@example.com",
    });

    expect(stored.id).toMatch(UUID_PATTERN);
    expect(stored.ownerEmail).toBe("owner@example.com");
    expect(stored.size).toBe(PNG_BYTES.byteLength);

    const putCalls = blobMock.put.mock.calls;
    expect(putCalls).toHaveLength(2);
    expect(putCalls[0][0]).toBe(`attachments/${stored.id}.bin`);
    expect(putCalls[0][2]).toMatchObject({
      access: "private",
      contentType: "image/png",
      token: "test-token",
      addRandomSuffix: false,
      allowOverwrite: false,
    });
    expect(putCalls[1][0]).toBe(`attachments/${stored.id}.json`);
    expect(putCalls[1][2]).toMatchObject({
      access: "private",
      contentType: "application/json",
      token: "test-token",
    });

    const read = await storage.read(stored.id);
    expect(read?.metadata).toEqual(stored);
    expect(read?.data).toEqual(PNG_BYTES);

    await expect(storage.delete(stored.id)).resolves.toBe(true);
    expect(store.size).toBe(0);
    await expect(storage.read(stored.id)).resolves.toBeNull();
  });

  it("builds pathnames only from the generated UUID, never the filename", async () => {
    const storage = new VercelBlobStorage("test-token");

    const stored = await storage.save({
      data: PNG_BYTES,
      filename: "../../evil/photo.png",
      mimeType: "image/png",
    });

    for (const call of blobMock.put.mock.calls) {
      expect(call[0]).toMatch(/^attachments\/[0-9a-f-]{36}\.(bin|json)$/);
      expect(call[0]).not.toContain("evil");
      expect(call[0]).not.toContain("photo");
    }
    expect(stored.ownerEmail).toBeUndefined();
  });

  it("returns null for a missing id", async () => {
    const storage = new VercelBlobStorage("test-token");
    await expect(storage.read(randomUUID())).resolves.toBeNull();
  });

  it("returns null when the binary is missing but the sidecar exists", async () => {
    const storage = new VercelBlobStorage("test-token");
    const id = randomUUID();
    store.set(`attachments/${id}.json`, {
      body: JSON.stringify({
        id,
        filename: "photo.png",
        mimeType: "image/png",
        size: PNG_BYTES.byteLength,
        createdAt: new Date().toISOString(),
      }),
      contentType: "application/json",
    });

    await expect(storage.read(id)).resolves.toBeNull();
  });

  it("rejects invalid ids without touching Blob", async () => {
    const storage = new VercelBlobStorage("test-token");

    await expect(storage.read("../../etc/passwd")).rejects.toMatchObject({
      code: "INVALID_FILE_ID",
    });
    await expect(storage.delete("not-a-uuid")).rejects.toMatchObject({
      code: "INVALID_FILE_ID",
    });
    expect(blobMock.get).not.toHaveBeenCalled();
    expect(blobMock.del).not.toHaveBeenCalled();
  });

  it("delete returns false for a missing id", async () => {
    const storage = new VercelBlobStorage("test-token");
    await expect(storage.delete(randomUUID())).resolves.toBe(false);
  });

  it("rejects a corrupt sidecar", async () => {
    const storage = new VercelBlobStorage("test-token");
    const id = randomUUID();
    store.set(`attachments/${id}.bin`, {
      body: Buffer.from(PNG_BYTES),
      contentType: "image/png",
    });
    store.set(`attachments/${id}.json`, {
      body: JSON.stringify({ bogus: true }),
      contentType: "application/json",
    });

    await expect(storage.read(id)).rejects.toMatchObject({
      code: "STORAGE_ERROR",
      message: "File metadata is corrupt",
    });
  });

  it("cleans up the binary when writing the sidecar fails", async () => {
    const storage = new VercelBlobStorage("test-token");
    blobMock.put
      .mockImplementationOnce(
        async (
          pathname: string,
          body: unknown,
          options?: { contentType?: string }
        ) => {
          store.set(pathname, { body, contentType: options?.contentType });
          return { pathname };
        }
      )
      .mockRejectedValueOnce(new Error("blob unavailable"));

    await expect(
      storage.save({
        data: PNG_BYTES,
        filename: "photo.png",
        mimeType: "image/png",
      })
    ).rejects.toMatchObject({ code: "STORAGE_ERROR" });
    expect(store.size).toBe(0);
  });

  it("requires a token", () => {
    expect(() => new VercelBlobStorage("")).toThrow(/BLOB_READ_WRITE_TOKEN/);
  });
});

describe("LocalFileStorage ownerEmail", () => {
  it("persists ownerEmail in the sidecar and reads it back", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "uploads-test-"));
    try {
      const storage = new LocalFileStorage(dir);

      const withOwner = await storage.save({
        data: PNG_BYTES,
        filename: "photo.png",
        mimeType: "image/png",
        ownerEmail: "owner@example.com",
      });
      const sidecar = JSON.parse(
        await readFile(path.join(dir, `${withOwner.id}.json`), "utf8")
      ) as { ownerEmail?: string };
      expect(sidecar.ownerEmail).toBe("owner@example.com");
      expect((await storage.read(withOwner.id))?.metadata.ownerEmail).toBe(
        "owner@example.com"
      );

      const withoutOwner = await storage.save({
        data: PNG_BYTES,
        filename: "photo.png",
        mimeType: "image/png",
      });
      expect(withoutOwner.ownerEmail).toBeUndefined();
      expect((await storage.read(withoutOwner.id))?.metadata.ownerEmail).toBe(
        undefined
      );
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe("getFileStorage", () => {
  const envKeys = ["STORAGE_DRIVER", "BLOB_READ_WRITE_TOKEN"] as const;
  const savedEnv = new Map<string, string | undefined>();

  beforeEach(() => {
    for (const key of envKeys) {
      savedEnv.set(key, process.env[key]);
    }
  });

  afterEach(() => {
    for (const key of envKeys) {
      const value = savedEnv.get(key);
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
    vi.resetModules();
  });

  it("defaults to local storage", async () => {
    delete process.env.STORAGE_DRIVER;
    const { getFileStorage } = await import("./index");
    const { LocalFileStorage: FreshLocalFileStorage } = await import(
      "./local-storage"
    );
    expect(getFileStorage()).toBeInstanceOf(FreshLocalFileStorage);
  });

  it("selects Vercel Blob storage when configured with a token", async () => {
    process.env.STORAGE_DRIVER = "vercel-blob";
    process.env.BLOB_READ_WRITE_TOKEN = "test-token";
    const { getFileStorage } = await import("./index");
    const { VercelBlobStorage: FreshVercelBlobStorage } = await import(
      "./vercel-blob-storage"
    );
    expect(getFileStorage()).toBeInstanceOf(FreshVercelBlobStorage);
  });

  it("throws instead of falling back when the Blob token is missing", async () => {
    process.env.STORAGE_DRIVER = "vercel-blob";
    delete process.env.BLOB_READ_WRITE_TOKEN;
    const { getFileStorage } = await import("./index");
    expect(() => getFileStorage()).toThrow(/BLOB_READ_WRITE_TOKEN/);
  });

  it("throws on an unsupported driver", async () => {
    process.env.STORAGE_DRIVER = "s3";
    const { getFileStorage } = await import("./index");
    expect(() => getFileStorage()).toThrow(/Unsupported STORAGE_DRIVER/);
  });
});
