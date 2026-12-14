import { readPositiveInt } from "../lib/attachment-download.js";
import { getVisionModel } from "../models/models.js";
import { httpAttachmentReader } from "./attachment-reader.js";
import { createFetchImageTool } from "./fetch_image.tool.js";

/**
 * Application wiring for fetch_image. This is the only place that combines the
 * portable tool with environment settings, the vision model and the HTTP
 * attachment adapter.
 */
export const fetchImage = createFetchImageTool(
  {
    attachments: httpAttachmentReader,
    getVisionModel,
  },
  {
    maxBytes: readPositiveInt("FETCH_FILE_MAX_BYTES", 15 * 1024 * 1024),
    timeoutMs: readPositiveInt("FETCH_FILE_TIMEOUT_MS", 15_000),
  },
);
