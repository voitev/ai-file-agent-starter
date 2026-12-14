import {
  downloadAttachment,
  parseAllowedOrigins,
  resolveAttachmentUrlWithOrigins,
} from "../lib/attachment-download.js";
import type { AttachmentReader } from "./ports.js";

/**
 * HTTP implementation of the AttachmentReader port.
 *
 * The allowlist is parsed lazily so a missing FETCH_FILE_ALLOWED_ORIGINS only
 * fails when an attachment tool actually resolves a URL.
 */
export const httpAttachmentReader: AttachmentReader = {
  resolve(input, context) {
    return resolveAttachmentUrlWithOrigins(
      input,
      context.toolName,
      parseAllowedOrigins(process.env.FETCH_FILE_ALLOWED_ORIGINS),
    );
  },
  download: downloadAttachment,
};
