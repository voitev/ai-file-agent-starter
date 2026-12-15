import { describe, expect, it } from "vitest";

import { SUPPORTED_ATTACHMENT_MIME_TYPES } from "./constants";
import {
  getAttachmentKindFromFilename,
  getAttachmentKindFromMime,
  getMimeTypeFromFilename,
  isSupportedMimeForKind,
  normalizeMimeType,
} from "./mime";

describe("normalizeMimeType", () => {
  it("strips parameters and normalizes casing", () => {
    expect(normalizeMimeType("Text/Plain; charset=utf-8")).toBe("text/plain");
    expect(normalizeMimeType("  audio/mpeg  ")).toBe("audio/mpeg");
  });

  it("maps browser aliases to canonical types", () => {
    expect(normalizeMimeType("audio/x-wav")).toBe("audio/wav");
    expect(normalizeMimeType("audio/wave")).toBe("audio/wav");
    expect(normalizeMimeType("audio/vnd.wave")).toBe("audio/wav");
    expect(normalizeMimeType("text/x-markdown")).toBe("text/markdown");
    expect(normalizeMimeType("text/x-csv")).toBe("text/csv");
    expect(normalizeMimeType("application/x-json")).toBe("application/json");
  });

  it("keeps an empty value empty", () => {
    expect(normalizeMimeType("")).toBe("");
    expect(normalizeMimeType(" ;charset=utf-8")).toBe("");
  });
});

describe("getAttachmentKindFromMime", () => {
  it("maps every supported MIME type to its kind", () => {
    expect(getAttachmentKindFromMime("image/jpeg")).toBe("image");
    expect(getAttachmentKindFromMime("image/gif")).toBe("image");
    expect(getAttachmentKindFromMime("image/avif")).toBe("image");
    expect(getAttachmentKindFromMime("audio/mpeg")).toBe("audio");
    expect(getAttachmentKindFromMime("audio/wav")).toBe("audio");
    expect(getAttachmentKindFromMime("application/pdf")).toBe("pdf");
    expect(
      getAttachmentKindFromMime(
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      )
    ).toBe("document");
    expect(getAttachmentKindFromMime("text/plain")).toBe("text");
    expect(getAttachmentKindFromMime("text/markdown")).toBe("text");
    expect(getAttachmentKindFromMime("text/csv")).toBe("text");
    expect(getAttachmentKindFromMime("application/json")).toBe("text");
  });

  it("normalizes parameters and aliases", () => {
    expect(getAttachmentKindFromMime("audio/x-wav")).toBe("audio");
    expect(getAttachmentKindFromMime("text/markdown; charset=utf-8")).toBe(
      "text"
    );
  });

  it("returns null for unsupported types", () => {
    expect(getAttachmentKindFromMime("application/zip")).toBeNull();
    expect(getAttachmentKindFromMime("video/mp4")).toBeNull();
    expect(getAttachmentKindFromMime("")).toBeNull();
  });
});

describe("getMimeTypeFromFilename", () => {
  it("resolves every supported extension", () => {
    expect(getMimeTypeFromFilename("photo.JPG")).toBe("image/jpeg");
    expect(getMimeTypeFromFilename("photo.jpeg")).toBe("image/jpeg");
    expect(getMimeTypeFromFilename("anim.gif")).toBe("image/gif");
    expect(getMimeTypeFromFilename("photo.avif")).toBe("image/avif");
    expect(getMimeTypeFromFilename("voice.mp3")).toBe("audio/mpeg");
    expect(getMimeTypeFromFilename("voice.wav")).toBe("audio/wav");
    expect(getMimeTypeFromFilename("report.pdf")).toBe("application/pdf");
    expect(getMimeTypeFromFilename("report.DOCX")).toBe(
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    );
    expect(getMimeTypeFromFilename("notes.txt")).toBe("text/plain");
    expect(getMimeTypeFromFilename("README.md")).toBe("text/markdown");
    expect(getMimeTypeFromFilename("data.csv")).toBe("text/csv");
    expect(getMimeTypeFromFilename("data.json")).toBe("application/json");
  });

  it("returns null when the extension is unknown or missing", () => {
    expect(getMimeTypeFromFilename("archive.zip")).toBeNull();
    expect(getMimeTypeFromFilename("Makefile")).toBeNull();
    expect(getMimeTypeFromFilename(".md")).toBeNull();
    expect(getMimeTypeFromFilename("notes.")).toBeNull();
    expect(getMimeTypeFromFilename("")).toBeNull();
  });
});

describe("getAttachmentKindFromFilename", () => {
  it("derives the kind from the extension", () => {
    expect(getAttachmentKindFromFilename("anim.gif")).toBe("image");
    expect(getAttachmentKindFromFilename("voice.mp3")).toBe("audio");
    expect(getAttachmentKindFromFilename("report.pdf")).toBe("pdf");
    expect(getAttachmentKindFromFilename("report.docx")).toBe("document");
    expect(getAttachmentKindFromFilename("README.md")).toBe("text");
    expect(getAttachmentKindFromFilename("archive.zip")).toBeNull();
  });
});

describe("isSupportedMimeForKind", () => {
  it("accepts the new types in their own kind", () => {
    expect(isSupportedMimeForKind("image", "image/gif")).toBe(true);
    expect(isSupportedMimeForKind("image", "image/avif")).toBe(true);
    expect(isSupportedMimeForKind("audio", "audio/mpeg")).toBe(true);
    expect(isSupportedMimeForKind("audio", "audio/wav")).toBe(true);
    expect(isSupportedMimeForKind("text", "text/markdown")).toBe(true);
    expect(isSupportedMimeForKind("text", "text/csv")).toBe(true);
    expect(isSupportedMimeForKind("text", "application/json")).toBe(true);
    expect(
      isSupportedMimeForKind(
        "document",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      )
    ).toBe(true);
  });

  it("rejects a type that belongs to another kind", () => {
    expect(isSupportedMimeForKind("image", "audio/mpeg")).toBe(false);
    expect(isSupportedMimeForKind("text", "image/gif")).toBe(false);
    expect(isSupportedMimeForKind("document", "application/pdf")).toBe(false);
  });
});

describe("SUPPORTED_ATTACHMENT_MIME_TYPES", () => {
  it("contains every MIME type required by the stage 2 and 3 contracts", () => {
    expect(SUPPORTED_ATTACHMENT_MIME_TYPES).toEqual(
      expect.arrayContaining([
        "image/jpeg",
        "image/png",
        "image/webp",
        "image/gif",
        "image/avif",
        "audio/webm",
        "audio/ogg",
        "audio/mp4",
        "audio/mpeg",
        "audio/wav",
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "text/plain",
        "text/markdown",
        "text/csv",
        "application/json",
      ])
    );
  });
});
