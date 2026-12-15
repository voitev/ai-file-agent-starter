import { readPositiveInt } from "../lib/attachment-download.js";
import { httpAttachmentReader } from "./attachment-reader.js";
import { createFetchTextTool } from "./fetch_text.tool.js";

/**
 * Application wiring for fetch_text. This is the only place that combines the
 * portable tool with environment settings and the HTTP attachment reader.
 */
const fetchMaxBytes = readPositiveInt(
  "FETCH_FILE_MAX_BYTES",
  15 * 1024 * 1024,
);
const textMaxBytes = readPositiveInt("TEXT_MAX_BYTES", 1024 * 1024);

export const fetchText = createFetchTextTool(
  { attachments: httpAttachmentReader },
  {
    maxBytes: Math.min(textMaxBytes, fetchMaxBytes),
    maxChars: readPositiveInt("TEXT_MAX_CHARS", 20_000),
    timeoutMs: readPositiveInt("FETCH_FILE_TIMEOUT_MS", 15_000),
  },
);
