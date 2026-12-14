# Portable fetch_image tool and central model configuration

## Goal

Make `fetch_image` reusable outside this repository without changing its
agent-facing behavior, and centralize all chat/vision model configuration in
`src/models/models.ts`.

Only `fetch_image` was refactored in this phase. `fetch_audio` and `fetch_pdf`
were migrated later using the same pattern.

## Decisions

- The tool is split into a portable factory and an application composition root.
- Application-specific dependencies are injected through ports.
- Environment variables are read only in the composition root.
- `fetch_image` keeps returning plain text.
- `VISION_MODEL` stays required and is validated lazily when the tool is called.
- Existing agent imports (`./tools/fetch_image.js`) remain unchanged.
- `fetch_audio` and `fetch_pdf` behavior was preserved during the image phase;
  both were migrated later using the same pattern.

## Architecture

```text
agent.ts / hitl-agent.ts / img-agent.ts
        │
        ▼
src/tools/fetch_image.ts          composition root
        ├── src/models/models.ts        model registry + getVisionModel
        ├── src/tools/attachment-reader.ts  HTTP attachment adapter
        └── env settings                FETCH_FILE_*
        │
        ▼
src/tools/fetch_image.tool.ts     portable factory
        ├── src/tools/ports.ts          AttachmentReader, VisionModelFactory
        └── zod + sharp + @langchain/core
```

Rules:

- `fetch_image.tool.ts` must not read `process.env`, import `models.ts`, or
  import application adapters.
- `fetch_image.ts` is the only place that knows about environment variables,
  the concrete model provider and the HTTP attachment reader.
- `ports.ts` contains shared contracts (`AttachmentReader`, `DownloadOptions`,
  `VisionModelFactory`, `AttachmentError`).
- Settings are split into dependencies (injected), policy (typed settings with
  defaults) and per-call input (Zod schema).

## Files

New:

- `src/tools/ports.ts`
- `src/tools/fetch_image.tool.ts`
- `src/tools/attachment-reader.ts`
- `src/tools/fetch_image.test.ts`
- `src/models/models.test.ts`

Changed:

- `src/models/models.ts`
- `src/lib/attachment-download.ts`
- `src/tools/fetch_image.ts`
- `.env.example`
- `README.md`
- `.opencode/skills/agent-tools-design/SKILL.md`

## Model configuration

`src/models/models.ts` exports:

- `model` — chat model, `AGENT_MODEL`, default
  `deepseek/deepseek-v4.1-flash-1017`;
- `structured_model` — structured output model, `STRUCTURED_MODEL`, default
  `openai/gpt-oss-20b`;
- `getVisionModel(): BaseChatModel` — required `VISION_MODEL`, no default.

Returning `BaseChatModel` from `getVisionModel` lets the provider be replaced in
`models.ts` without changing the tool.

## Behavior preservation

- Tool output remains plain text.
- Error messages and limits are unchanged:
  - `FETCH_FILE_MAX_BYTES` default 15 MB;
  - `FETCH_FILE_TIMEOUT_MS` default 15 s;
  - processed image limit 1.5 MB;
  - system prompt and default task unchanged.
- Missing `VISION_MODEL` fails only when `fetch_image` is invoked.
- Missing `FETCH_FILE_ALLOWED_ORIGINS` fails only when an attachment URL is
  resolved.

## Tests

- `fetch_image.test.ts` uses fake `AttachmentReader` and `VisionModelFactory`
  instances. It covers:
  - successful download and model invocation;
  - data URI and task forwarding;
  - settings passed to the downloader;
  - missing input;
  - non-image content type;
  - invalid image magic bytes;
  - empty model response.
- `models.test.ts` covers default model ids, env overrides and missing
  `VISION_MODEL`.

## Verification

- `npm run typecheck`
- `npm test`

## Follow-up

Migrate the remaining attachment tools to the same factory + ports composition:

- [x] `fetch_audio` — see `plans/fetch-audio-portable-tool.md` (`Transcriber` port,
  pure helpers moved to `src/tools/`);
- [x] `fetch_pdf` — see `plans/fetch-pdf-portable-tool.md` (`PdfExtractor` port,
  pure helpers moved to `src/tools/`).

## Status

- [x] Centralize model configuration in `src/models/models.ts`
- [x] Add portable tool contracts in `src/tools/ports.ts`
- [x] Add HTTP attachment adapter
- [x] Refactor `fetch_image` into factory + composition root
- [x] Add tests for `fetch_image` and model configuration
- [x] Update `.env.example`
- [x] Document the pattern in README and `agent-tools-design` skill
- [x] Run typecheck and tests
