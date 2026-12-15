import { readPositiveInt } from "../lib/attachment-download.js";
import { transcribeAudio } from "../services/transcription.js";
import { httpAttachmentReader } from "./attachment-reader.js";
import { createFetchAudioTool } from "./fetch_audio.tool.js";

/**
 * Application wiring for fetch_audio. This is the only place that combines the
 * portable tool with environment settings, the transcription adapter and the
 * HTTP attachment reader.
 */
const fetchMaxBytes = readPositiveInt(
  "FETCH_FILE_MAX_BYTES",
  15 * 1024 * 1024,
);
const audioMaxBytes = readPositiveInt("AUDIO_MAX_BYTES", 10 * 1024 * 1024);

export const fetchAudio = createFetchAudioTool(
  {
    attachments: httpAttachmentReader,
    transcribe: transcribeAudio,
  },
  {
    maxBytes: Math.min(audioMaxBytes, fetchMaxBytes),
    timeoutMs: readPositiveInt("FETCH_FILE_TIMEOUT_MS", 15_000),
  },
);
