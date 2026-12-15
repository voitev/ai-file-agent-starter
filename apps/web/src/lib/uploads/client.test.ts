import { describe, expect, it } from "vitest";

import { validateFileForUpload } from "./client";

function toBlobPart(bytes: string | Buffer): BlobPart {
  return typeof bytes === "string" ? bytes : new Uint8Array(bytes);
}

function makeFile(bytes: string | Buffer, name: string, type = ""): File {
  return new File([toBlobPart(bytes)], name, { type });
}

describe("validateFileForUpload", () => {
  it("accepts text-like files with a canonical MIME type", () => {
    expect(
      validateFileForUpload(makeFile("# Title", "notes.md", "text/markdown"))
    ).toBeNull();
    expect(
      validateFileForUpload(makeFile("a,b", "data.csv", "text/csv"))
    ).toBeNull();
    expect(
      validateFileForUpload(
        makeFile('{"a":1}', "data.json", "application/json")
      )
    ).toBeNull();
  });

  it("accepts a DOCX file with the canonical MIME type", () => {
    expect(
      validateFileForUpload(
        makeFile(
          "PK",
          "report.docx",
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        )
      )
    ).toBeNull();
  });

  it("falls back to the extension when the MIME type is empty", () => {
    expect(
      validateFileForUpload(makeFile("# Title", "notes.md", ""))
    ).toBeNull();
    expect(validateFileForUpload(makeFile("RIFF", "voice.wav", ""))).toBeNull();
    expect(validateFileForUpload(makeFile("PK", "report.docx", ""))).toBeNull();
    expect(
      validateFileForUpload(makeFile("GIF89a", "anim.gif", ""))
    ).toBeNull();
  });

  it("falls back to the extension for generic MIME types", () => {
    expect(
      validateFileForUpload(
        makeFile("RIFF", "voice.wav", "application/octet-stream")
      )
    ).toBeNull();
  });

  it("accepts a known extension even when the browser reports a foreign type", () => {
    // Windows reports .csv as application/vnd.ms-excel and some browsers .md as
    // text/html. The extension keeps the file uploadable; the server decides.
    expect(
      validateFileForUpload(
        makeFile("a,b", "data.csv", "application/vnd.ms-excel")
      )
    ).toBeNull();
    expect(
      validateFileForUpload(makeFile("# Title", "notes.md", "text/html"))
    ).toBeNull();
  });

  it("rejects an unsupported type when neither MIME nor extension is known", () => {
    expect(
      validateFileForUpload(makeFile("<html></html>", "page.html", "text/html"))
    ).toContain("Only JPEG, PNG, WebP, GIF, and AVIF images");
  });

  it("lets the server validate an unknown file when the MIME type is empty", () => {
    expect(validateFileForUpload(makeFile("hello", "notes", ""))).toBeNull();
  });

  it("rejects an empty file", () => {
    expect(
      validateFileForUpload(makeFile("", "notes.md", "text/markdown"))
    ).toBe("The selected file is empty.");
  });

  it("enforces the document limit", () => {
    const oversized = "a".repeat(25 * 1024 * 1024 + 1);

    expect(
      validateFileForUpload(
        makeFile(
          oversized,
          "report.docx",
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        )
      )
    ).toBe("Document must be 25 MB or smaller.");
  });

  it("enforces the text limit", () => {
    const oversized = "a".repeat(1024 * 1024 + 1);

    expect(
      validateFileForUpload(makeFile(oversized, "notes.md", "text/markdown"))
    ).toBe("Text must be 1 MB or smaller.");
  });
});
