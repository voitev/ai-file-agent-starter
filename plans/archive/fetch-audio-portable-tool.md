# Portable fetch_audio tool

## Goal

Bring `fetch_audio` to the same portable factory + ports + composition root
pattern as `fetch_image`, without changing its agent-facing behavior.

## Decisions

- `fetch_audio` keeps its input schema, result shapes and error codes.
- The tool receives an `AttachmentReader` and a `Transcriber` through ports.
- Environment variables are read only in the composition root.
- `transcribeAudio` stays an env-aware OpenRouter adapter behind the
  `Transcriber` port; lazy configuration errors are preserved.
- Pure helpers move to `src/tools/` so portable tools do not import from
  `src/lib/` or `src/services/`.
- `fetch_pdf` only receives a mechanical import-path update.

## Architecture

```text
agent.ts
   │
   ▼
src/tools/fetch_audio.ts          composition root
   ├── src/tools/ports.ts              AttachmentReader, Transcriber, errors
   ├── src/tools/audio-format.ts       pure format validation
   ├── src/tools/chat-attachments.ts   pure attachment reference parser
   └── src/services/transcription.ts   OpenRouter adapter
   │
   ▼
src/tools/fetch_audio.tool.ts     portable factory
```

## Files

New:

- `src/tools/fetch_audio.tool.ts`

Moved:

- `src/lib/audio-format.ts` → `src/tools/audio-format.ts`
- `src/lib/audio-format.test.ts` → `src/tools/audio-format.test.ts`
- `src/lib/chat-attachments.ts` → `src/tools/chat-attachments.ts`
- `src/lib/chat-attachments.test.ts` → `src/tools/chat-attachments.test.ts`

Changed:

- `src/tools/ports.ts`
- `src/tools/fetch_audio.ts`
- `src/tools/fetch_audio.test.ts`
- `src/services/transcription.ts`
- `src/lib/attachment-download.ts`
- `src/tools/fetch_pdf.ts`
- `README.md`
- `.opencode/skills/agent-tools-design/SKILL.md`
- `plans/fetch-image-portable-tool.md`

## Ports

Add to `src/tools/ports.ts`:

- `AudioFormat`;
- `TranscriptionErrorCode`;
- `TranscriptionError`;
- `TranscribeAudioInput`;
- `TranscribeAudioResult`;
- `Transcriber`.

`services/transcription.ts` imports and re-exports these contracts so existing
imports keep working.

## Tool settings

```ts
export interface FetchAudioDeps {
  attachments: AttachmentReader;
  transcribe: Transcriber;
}

export interface FetchAudioSettings {
  maxBytes: number; // effective limit: min(AUDIO_MAX_BYTES, FETCH_FILE_MAX_BYTES)
  timeoutMs: number;
  toolName: string;
  description: string;
}
```

## Composition root

```ts
const fetchMaxBytes = readPositiveInt("FETCH_FILE_MAX_BYTES", 15 * 1024 * 1024);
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
```

## Behavior preservation

- Tool name and description unchanged.
- Input schema unchanged.
- Success and error result shapes unchanged.
- Error codes and messages unchanged.
- Effective byte limit `min(10 MB, 15 MB)` and 15 s download timeout unchanged.
- Missing `AUDIO_TRANSCRIPTION_MODEL` / `OPENROUTER_API_KEY` still fails when
  transcription runs, not at graph start.
- `fetch_pdf` logic unchanged.

## Tests

- Rewrite `fetch_audio.test.ts` with fake `AttachmentReader` and `Transcriber`.
- Keep coverage for:
  - success by `attachmentId` and `fetchUrl`;
  - `language` / `prompt` forwarding;
  - missing attachment;
  - image instead of audio;
  - unsupported content type;
  - `TOO_LARGE`, `DOWNLOAD_FAILED`, `URL_NOT_ALLOWED`;
  - `PROVIDER_ERROR`, `CONFIG_ERROR`, `EMPTY_TRANSCRIPT`, `INTERNAL_ERROR`;
  - tool JSON schema.
- Keep `transcription.test.ts` as adapter tests.
- Move helper tests with their modules.

## Verification

- `npm run typecheck`
- `npm test`

## Status

- [x] Save plan
- [x] Add ports and transcription contracts
- [x] Move pure helper modules
- [x] Create portable `fetch_audio` factory
- [x] Add `fetch_audio` composition root
- [x] Rewrite `fetch_audio` tests
- [x] Update documentation
- [x] Run typecheck and tests
