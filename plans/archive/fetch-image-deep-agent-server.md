# `fetch_image` tool - `deep-agent-server`

> **Status:** implemented with a different response contract than the draft below.
> `fetch_image` now downloads the attachment, normalizes it to JPEG, and asks a separate
> OpenRouter vision model (`VISION_MODEL`) with a tool-level system prompt and the
> agent-provided `task`. It returns plain text, not `image_url` content blocks. Origins
> are allowlisted via `FETCH_FILE_ALLOWED_ORIGINS`. The rest of this file is kept as the
> original design reference.

Short reference for implementing the agent-side image fetch. The Next.js UI already
uploads images and exposes them at `GET /api/files/<uuid>`; the human message contains:

```text
[[CHAT_ATTACHMENTS]]{"attachments":[{"id":"...","filename":"cat.png","mimeType":"image/png","size":12345,"url":"/api/files/...","fetchUrl":"http://127.0.0.1:3000/api/files/..."}],"hint":"Use the fetch_image tool with fetchUrl to view the attached image."}[[/CHAT_ATTACHMENTS]]
```

## Files

- Add `src/tools/fetch_image.ts`.
- Register the tool in the graph(s) used by the UI, at minimum `src/img-agent.ts`
  (`image-generator`). Add it to `src/hitl-agent.ts` too if attachments should work on
  `vocabulary-hitl`.
- Add `CHAT_UI_BASE_URL` to the backend `.env`.
- Do not add it to `interruptOn`; fetching should run automatically.

## Input

Primary field: `fetchUrl`. Accept `url` as an optional alias and resolve it against
`CHAT_UI_BASE_URL` so a relative `/api/files/<uuid>` still works.

```ts
schema: z.object({
  fetchUrl: z.url().optional(),
  url: z.string().optional(),
}).refine((v) => Boolean(v.fetchUrl ?? v.url), {
  message: "fetchUrl is required",
})
```

## URL validation

- Load `CHAT_UI_BASE_URL` (default `http://127.0.0.1:3000`).
- Resolve the input to an absolute URL.
- Allow only `http:` / `https:`.
- Allow only the configured origin (`url.origin === baseUrl.origin`).
- Allow only pathname `/api/files/<uuid>` (UUID regex).
- Reject credentials, query strings, and hashes.
- Use `fetch(..., { redirect: "error" })`; no redirects to other hosts.

Set the frontend and backend to the same origin:

```env
# ui/.env.local
NEXT_PUBLIC_APP_ORIGIN=http://127.0.0.1:3000

# deep-agent-server/.env
CHAT_UI_BASE_URL=http://127.0.0.1:3000
```

If the UI uses `localhost` while the backend allowlists `127.0.0.1`, the tool will reject
the URL.

## Download

```ts
const response = await fetch(target, {
  redirect: "error",
  signal: AbortSignal.timeout(FETCH_IMAGE_TIMEOUT_MS),
  headers: { Accept: "image/jpeg,image/png,image/webp" },
});
```

- Timeout: `FETCH_IMAGE_TIMEOUT_MS`, default `10000`.
- Max bytes: `FETCH_IMAGE_MAX_BYTES`, default `10 * 1024 * 1024`.
- Check `response.ok`, `Content-Type` (`image/jpeg`, `image/png`, `image/webp`), and
  `Content-Length` when present.
- Read with a hard cap; do not rely only on `Content-Length`.
- Verify magic bytes: JPEG `FF D8 FF`, PNG `89 50 4E 47 0D 0A 1A 0A`, WebP `RIFF....WEBP`.

What arrives over HTTP: raw image bytes, not multipart/JSON. Example headers:

```text
content-type: image/png
content-length: 68
cache-control: private, max-age=31536000, immutable
etag: "..."
x-content-type-options: nosniff
content-disposition: inline; filename*=UTF-8''test.png
```

## Image processing (sharp)

```ts
const input = sharp(buffer, {
  limitInputPixels: 40_000_000,
  failOn: "error",
});

const { data, info } = await input
  .rotate() // apply EXIF orientation
  .resize({
    width: 1568,
    height: 1568,
    fit: "inside",
    withoutEnlargement: true,
  })
  .flatten({ background: "#ffffff" })
  .jpeg({ quality: 85, mozjpeg: true })
  .toBuffer({ resolveWithObject: true });
```

- JPEG is the safest format across vision providers.
- If `info.size` is still above ~1.5 MB, retry at 1024 px / quality 75.
- `limitInputPixels` protects against decompression bombs.
- `failOn: "error"` rejects corrupt images.
- `sharp` is already a backend dependency.

## Return shape

Return an array of content blocks. `@langchain/core` (`_formatToolOutput`) sees an array
where every item has a `type`, wraps it into a `ToolMessage`, and fills `tool_call_id`
automatically. Do not construct a `ToolMessage` with a fake call id.

```ts
const dataUri = `data:image/jpeg;base64,${data.toString("base64")}`;

return [
  {
    type: "text",
    text: `Fetched image (${info.width}x${info.height}, ${data.length} bytes).`,
  },
  {
    type: "image_url",
    image_url: { url: dataUri, detail: "auto" },
  },
];
```

The model then sees a normal tool result with a text summary and an image block. The
base64 data URI is stored in the LangGraph checkpoint as part of the tool message; keep
the compressed output small.

Optionally parse `Content-Disposition` for the original filename; otherwise use a generic
label. The tool does not need the attachment `id`.

## Registration and prompt

```ts
// src/img-agent.ts
import { fetchImage } from "./tools/fetch_image.js";

export const genImg = createDeepAgent({
  // ...
  tools: [approveWords, generateImageOpenRouter, generateVocabularyJson, fetchImage],
});
```

Add one system-prompt rule to the graph:

> If the user message contains `[[CHAT_ATTACHMENTS]]`, call `fetch_image` with the
> `fetchUrl` from the reference before answering questions about the image. Never guess
> the image contents.

Tool description:

> Fetch and view an image attached to the chat. Use the `fetchUrl` from the
> `[[CHAT_ATTACHMENTS]]` reference.

## Errors

- Throw safe, short errors: `URL not allowed`, `Image not found`, `Unsupported image type`,
  `Image too large`, `Image processing failed`.
- `ToolNode` converts thrown errors into an error `ToolMessage`, so the model can retry.
- Do not expose filesystem paths, stack traces, or response headers to the model.

## Tests

1. Upload a PNG/JPEG/WebP through the UI, copy `fetchUrl`, call the tool directly (or via
   a small script) and assert the result contains one `text` and one `image_url` block.
2. Negative cases:
   - wrong host / wrong path / non-UUID;
   - redirecting URL;
   - 404;
   - text file;
   - oversized file;
   - timeout.
3. Agent E2E: start UI on 3000 and `npm run dev` on 2024, select `image-generator` or
   `vocabulary-hitl`, send an image with "What is in this image?", verify the tool call,
   the tool result image block, and the model answer.
4. Regression: text-only chat, HITL approve/reject/edit, thread switching.

## Model note

`deepseek/deepseek-v4.1-flash-1017` through OpenRouter reports `text,image` input support.
`ChatOpenRouter` delegates conversion to `@langchain/openai`, which supports image content
blocks. DeepAgents `UnsupportedContentMiddleware` reads `model.profile`; the current
profile is empty, so image tool messages are not scrubbed. If the model is changed to a
text-only profile, expect images to be replaced with placeholders.
