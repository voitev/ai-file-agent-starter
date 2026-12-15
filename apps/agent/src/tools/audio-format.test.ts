import { describe, expect, it } from "vitest";

import {
  audioFormatFromContentType,
  detectAudioFormat,
  normalizeContentType,
  resolveAudioFormat,
} from "./audio-format.js";

const WEBM = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x00]);
const OGG = Buffer.from("OggS0000", "ascii");
const MP4 = Buffer.from([
  0x00, 0x00, 0x00, 0x20,
  0x66, 0x74, 0x79, 0x70,
  0x69, 0x73, 0x6f, 0x6d,
]);

describe("normalizeContentType", () => {
  it("strips parameters and lowercases the value", () => {
    expect(normalizeContentType("Audio/WebM; codecs=opus")).toBe("audio/webm");
  });
});

describe("audioFormatFromContentType", () => {
  it("maps supported MIME types", () => {
    expect(audioFormatFromContentType("audio/webm")).toBe("webm");
    expect(audioFormatFromContentType("audio/ogg")).toBe("ogg");
    expect(audioFormatFromContentType("audio/mp4")).toBe("m4a");
  });

  it("returns null for unsupported MIME types", () => {
    expect(audioFormatFromContentType("application/octet-stream")).toBeNull();
    expect(audioFormatFromContentType("image/png")).toBeNull();
  });
});

describe("detectAudioFormat", () => {
  it("detects WebM, Ogg, and MP4 magic bytes", () => {
    expect(detectAudioFormat(WEBM)).toBe("webm");
    expect(detectAudioFormat(OGG)).toBe("ogg");
    expect(detectAudioFormat(MP4)).toBe("m4a");
  });

  it("returns null for non-audio payloads", () => {
    expect(detectAudioFormat(Buffer.from([0xff, 0xd8, 0xff]))).toBeNull();
    expect(detectAudioFormat(Buffer.from("%PDF-1.4", "ascii"))).toBeNull();
  });
});

describe("resolveAudioFormat", () => {
  it("accepts matching Content-Type and magic bytes", () => {
    expect(resolveAudioFormat("audio/webm", WEBM)).toEqual({
      mimeType: "audio/webm",
      format: "webm",
    });
    expect(resolveAudioFormat("audio/ogg; codecs=opus", OGG)).toEqual({
      mimeType: "audio/ogg",
      format: "ogg",
    });
    expect(resolveAudioFormat("audio/mp4", MP4)).toEqual({
      mimeType: "audio/mp4",
      format: "m4a",
    });
  });

  it("rejects unsupported Content-Type values", () => {
    expect(() => resolveAudioFormat("application/pdf", WEBM)).toThrowError(
      expect.objectContaining({ code: "UNSUPPORTED_CONTENT_TYPE" }),
    );
  });

  it("rejects non-audio magic bytes", () => {
    expect(() =>
      resolveAudioFormat("audio/webm", Buffer.from("%PDF-1.4", "ascii")),
    ).toThrowError(expect.objectContaining({ code: "UNSUPPORTED_CONTENT_TYPE" }));
  });

  it("rejects a Content-Type and magic-byte mismatch", () => {
    expect(() => resolveAudioFormat("audio/webm", OGG)).toThrowError(
      expect.objectContaining({ code: "UNSUPPORTED_CONTENT_TYPE" }),
    );
  });
});
