/**
 * PDF signature checks.
 *
 * The PDF specification allows a small amount of leading data before the
 * `%PDF-` header, so the signature is searched in the first 1024 bytes rather
 * than only at offset 0. This matches the upload contract used by the chat UI.
 */
export const PDF_MAGIC = "%PDF-";
export const PDF_HEADER_SEARCH_BYTES = 1024;

export function isPdfBuffer(buffer: Buffer): boolean {
  if (buffer.length < PDF_MAGIC.length) {
    return false;
  }

  const header = buffer
    .subarray(0, Math.min(buffer.length, PDF_HEADER_SEARCH_BYTES))
    .toString("latin1");

  return header.includes(PDF_MAGIC);
}
