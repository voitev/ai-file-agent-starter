import { describe, expect, it } from "vitest";

import type { AttachmentKind } from "../types";
import {
  detectAttachmentMimeType,
  detectAudioMimeType,
  detectDocumentMimeType,
  detectImageMimeType,
  detectPdfMimeType,
  detectTextMimeType,
  sanitizeFilename,
  validateAttachmentFile,
} from "./validation";

const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const GIF87A = Buffer.from("GIF87a\u0000\u0000", "ascii");
const GIF89A = Buffer.from("GIF89a\u0000\u0000", "ascii");
const AVIF = Buffer.concat([
  Buffer.from([0x00, 0x00, 0x00, 0x1c]),
  Buffer.from("ftypavif", "ascii"),
]);
const AVIS = Buffer.concat([
  Buffer.from([0x00, 0x00, 0x00, 0x1c]),
  Buffer.from("ftypavis", "ascii"),
]);
const MP4 = Buffer.concat([
  Buffer.from([0x00, 0x00, 0x00, 0x20]),
  Buffer.from("ftypisom", "ascii"),
]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const WEBP = Buffer.concat([
  Buffer.from("RIFF", "ascii"),
  Buffer.from([0x1a, 0x00, 0x00, 0x00]),
  Buffer.from("WEBPVP8 ", "ascii"),
]);
const WAV = Buffer.concat([
  Buffer.from("RIFF", "ascii"),
  Buffer.from([0x24, 0x00, 0x00, 0x00]),
  Buffer.from("WAVEfmt ", "ascii"),
]);
const MP3_FRAME = Buffer.from([0xff, 0xfb, 0x90, 0x00]);
const MP3_ID3 = Buffer.concat([
  Buffer.from("ID3", "ascii"),
  Buffer.from([0x03, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]),
]);
const DOCX = Buffer.concat([
  Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x06, 0x00]),
  Buffer.from("word/document.xml", "ascii"),
  Buffer.from([0x00, 0x00, 0x00, 0x00]),
]);
const GENERIC_ZIP = Buffer.concat([
  Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x06, 0x00]),
  Buffer.from("xl/workbook.xml", "ascii"),
]);

const LIMITS: Record<AttachmentKind, number> = {
  image: 1024,
  audio: 1024,
  pdf: 1024,
  document: 1024,
  text: 1024,
};

function toBlobPart(bytes: Buffer | string): BlobPart {
  return typeof bytes === "string" ? bytes : new Uint8Array(bytes);
}

function makeFile(bytes: Buffer | string, name: string, type = ""): File {
  return new File([toBlobPart(bytes)], name, { type });
}

describe("detectImageMimeType", () => {
  it("detects GIF and AVIF magic bytes", () => {
    expect(detectImageMimeType(GIF87A)).toBe("image/gif");
    expect(detectImageMimeType(GIF89A)).toBe("image/gif");
    expect(detectImageMimeType(AVIF)).toBe("image/avif");
    expect(detectImageMimeType(AVIS)).toBe("image/avif");
  });

  it("does not treat WAV or plain MP4 as an image", () => {
    expect(detectImageMimeType(WAV)).toBeNull();
    expect(detectImageMimeType(MP4)).toBeNull();
    expect(detectImageMimeType(MP3_FRAME)).toBeNull();
  });
});

describe("detectAudioMimeType", () => {
  it("detects WAV and MP3 magic bytes", () => {
    expect(detectAudioMimeType(WAV)).toBe("audio/wav");
    expect(detectAudioMimeType(MP3_FRAME)).toBe("audio/mpeg");
    expect(detectAudioMimeType(MP3_ID3)).toBe("audio/mpeg");
  });

  it("returns null for non-audio payloads", () => {
    expect(detectAudioMimeType(PNG)).toBeNull();
    expect(detectAudioMimeType(WEBP)).toBeNull();
    expect(detectAudioMimeType(Buffer.from("plain text", "utf8"))).toBeNull();
  });

  it("rejects a frame sync with reserved version bits", () => {
    expect(
      detectAudioMimeType(Buffer.from([0xff, 0xeb, 0x90, 0x00]))
    ).toBeNull();
  });
});

describe("detectAttachmentMimeType", () => {
  it("resolves AVIF as an image before the audio detector sees ftyp", () => {
    expect(detectAttachmentMimeType(AVIF, "photo.avif")).toBe("image/avif");
    expect(detectAttachmentMimeType(MP4, "voice.mp4")).toBe("audio/mp4");
  });

  it("resolves text-like files by extension and bytes", () => {
    expect(detectAttachmentMimeType(Buffer.from("# Title"), "README.md")).toBe(
      "text/markdown"
    );
    expect(detectAttachmentMimeType(Buffer.from("a,b"), "data.csv")).toBe(
      "text/csv"
    );
    expect(detectAttachmentMimeType(Buffer.from('{"a":1}'), "data.json")).toBe(
      "application/json"
    );
  });

  it("resolves DOCX bytes as a document and rejects a renamed ZIP", () => {
    expect(detectAttachmentMimeType(DOCX, "report.docx")).toBe(DOCX_MIME);
    expect(detectAttachmentMimeType(GENERIC_ZIP, "report.docx")).toBeNull();
    expect(detectAttachmentMimeType(DOCX, "report.txt")).toBe(DOCX_MIME);
  });

  it("rejects a binary payload renamed to a text extension", () => {
    const binary = Buffer.from([0x00, 0x01, 0x02, 0x00]);

    expect(detectAttachmentMimeType(binary, "notes.md")).toBeNull();
    expect(detectAttachmentMimeType(binary, "notes.txt")).toBeNull();
  });
});

describe("detectTextMimeType", () => {
  it("maps each supported extension to its MIME type", () => {
    expect(detectTextMimeType(Buffer.from("text"), "notes.txt")).toBe(
      "text/plain"
    );
    expect(detectTextMimeType(Buffer.from("# md"), "notes.md")).toBe(
      "text/markdown"
    );
    expect(detectTextMimeType(Buffer.from("a,b"), "data.csv")).toBe("text/csv");
    expect(detectTextMimeType(Buffer.from("{}"), "data.json")).toBe(
      "application/json"
    );
  });

  it("rejects NUL bytes and invalid UTF-8", () => {
    expect(detectTextMimeType(Buffer.from("a\u0000b"), "notes.md")).toBeNull();
    expect(detectTextMimeType(Buffer.from([0xff]), "notes.md")).toBeNull();
  });

  it("rejects unsupported extensions", () => {
    expect(detectTextMimeType(Buffer.from("<html>"), "page.html")).toBeNull();
    expect(detectTextMimeType(Buffer.from("text"), "NOTES")).toBeNull();
  });
});

describe("detectDocumentMimeType", () => {
  it("detects a DOCX package by its main Word part entry", () => {
    expect(detectDocumentMimeType(DOCX)).toBe(DOCX_MIME);
  });

  it("rejects other ZIP packages and the bare ZIP signature", () => {
    expect(detectDocumentMimeType(GENERIC_ZIP)).toBeNull();
    expect(
      detectDocumentMimeType(Buffer.from([0x50, 0x4b, 0x03, 0x04]))
    ).toBeNull();
    expect(detectDocumentMimeType(Buffer.from("%PDF-1.7"))).toBeNull();
  });
});

describe("detectPdfMimeType", () => {
  it("detects the PDF signature", () => {
    expect(detectPdfMimeType(Buffer.from("%PDF-1.7"))).toBe("application/pdf");
  });
});

describe("validateAttachmentFile", () => {
  it("uses the bytes, not the client MIME type", async () => {
    const validated = await validateAttachmentFile(
      makeFile(GIF89A, "anim.gif", "application/octet-stream"),
      LIMITS
    );

    expect(validated).toMatchObject({
      kind: "image",
      mimeType: "image/gif",
      filename: "anim.gif",
    });
  });

  it("accepts text-like files with an empty browser MIME type", async () => {
    for (const sample of [
      { name: "notes.md", bytes: "# Title", mimeType: "text/markdown" },
      { name: "data.csv", bytes: "a,b", mimeType: "text/csv" },
      { name: "data.json", bytes: '{"a":1}', mimeType: "application/json" },
    ]) {
      const validated = await validateAttachmentFile(
        makeFile(sample.bytes, sample.name, ""),
        LIMITS
      );

      expect(validated).toMatchObject({
        kind: "text",
        mimeType: sample.mimeType,
        filename: sample.name,
      });
    }
  });

  it("accepts MP3 and WAV audio", async () => {
    for (const sample of [
      { name: "voice.mp3", bytes: MP3_FRAME, mimeType: "audio/mpeg" },
      { name: "voice.wav", bytes: WAV, mimeType: "audio/wav" },
    ]) {
      const validated = await validateAttachmentFile(
        makeFile(sample.bytes, sample.name, ""),
        LIMITS
      );

      expect(validated).toMatchObject({
        kind: "audio",
        mimeType: sample.mimeType,
      });
    }
  });

  it("accepts a DOCX file as kind document", async () => {
    const validated = await validateAttachmentFile(
      makeFile(DOCX, "report.docx", ""),
      LIMITS
    );

    expect(validated).toMatchObject({
      kind: "document",
      mimeType: DOCX_MIME,
      filename: "report.docx",
    });
  });

  it("rejects a ZIP archive renamed to .docx", async () => {
    await expect(
      validateAttachmentFile(
        makeFile(GENERIC_ZIP, "report.docx", DOCX_MIME),
        LIMITS
      )
    ).rejects.toMatchObject({ code: "UNSUPPORTED_FILE_TYPE" });
  });

  it("rejects an unsupported type", async () => {
    await expect(
      validateAttachmentFile(
        makeFile(Buffer.from("MZ\u0000"), "tool.exe"),
        LIMITS
      )
    ).rejects.toMatchObject({ code: "UNSUPPORTED_FILE_TYPE" });
  });

  it("rejects an empty file", async () => {
    await expect(
      validateAttachmentFile(makeFile("", "notes.md", "text/markdown"), LIMITS)
    ).rejects.toMatchObject({ code: "INVALID_FILE" });
  });

  it("enforces the per-kind limit", async () => {
    await expect(
      validateAttachmentFile(
        makeFile("abcdefghijk", "notes.md", "text/markdown"),
        { ...LIMITS, text: 4 }
      )
    ).rejects.toMatchObject({ code: "FILE_TOO_LARGE" });
    await expect(
      validateAttachmentFile(makeFile(DOCX, "report.docx", DOCX_MIME), {
        ...LIMITS,
        document: 4,
      })
    ).rejects.toMatchObject({ code: "FILE_TOO_LARGE" });
  });
});

describe("sanitizeFilename", () => {
  it("falls back to a generated name with the right extension", () => {
    expect(sanitizeFilename("", "text/markdown")).toBe("text.md");
    expect(sanitizeFilename("", "text/csv")).toBe("text.csv");
    expect(sanitizeFilename("", "application/json")).toBe("text.json");
    expect(sanitizeFilename("", "audio/mpeg")).toBe("audio.mp3");
    expect(sanitizeFilename("", "audio/wav")).toBe("audio.wav");
    expect(sanitizeFilename("", "image/gif")).toBe("image.gif");
    expect(sanitizeFilename("", "image/avif")).toBe("image.avif");
    expect(sanitizeFilename("", DOCX_MIME)).toBe("document.docx");
  });

  it("strips paths and control characters", () => {
    expect(sanitizeFilename("C:\\tmp\\notes.md", "text/markdown")).toBe(
      "notes.md"
    );
    expect(sanitizeFilename("a\u0001b.md", "text/markdown")).toBe("ab.md");
  });
});
