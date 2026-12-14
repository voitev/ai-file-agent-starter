import { describe, expect, it } from "vitest";

import { isPdfBuffer, PDF_HEADER_SEARCH_BYTES } from "./pdf-format.js";

function withPrefix(prefixBytes: number, header = "%PDF-1.7\n"): Buffer {
  return Buffer.concat([Buffer.alloc(prefixBytes, 0x20), Buffer.from(header)]);
}

describe("isPdfBuffer", () => {
  it("accepts a PDF signature at offset 0", () => {
    expect(isPdfBuffer(Buffer.from("%PDF-1.4\n"))).toBe(true);
  });

  it("accepts a signature inside the first 1024 bytes", () => {
    expect(isPdfBuffer(withPrefix(PDF_HEADER_SEARCH_BYTES - 5))).toBe(true);
  });

  it("rejects a signature after the first 1024 bytes", () => {
    expect(isPdfBuffer(withPrefix(PDF_HEADER_SEARCH_BYTES))).toBe(false);
  });

  it("rejects non-PDF content", () => {
    expect(isPdfBuffer(Buffer.from([0x89, 0x50, 0x4e, 0x47]))).toBe(false);
    expect(isPdfBuffer(Buffer.from([0x52, 0x49, 0x46, 0x46]))).toBe(false);
  });

  it("rejects empty and truncated headers", () => {
    expect(isPdfBuffer(Buffer.alloc(0))).toBe(false);
    expect(isPdfBuffer(Buffer.from("%PDF"))).toBe(false);
  });
});
