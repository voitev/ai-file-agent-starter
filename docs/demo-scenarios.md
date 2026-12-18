# Demo scenarios

Six scenarios that prove the starter works end to end: upload, server-side
validation, storage, agent tool call, and an answer grounded in the file.
They are the acceptance checklist for the live demo.

## Prerequisites

1. Finish the quickstart in the root [README](../README.md): both
   processes running, `.env` files filled in, `AGENT_FILE_SERVICE_TOKEN`
   identical on both sides.
2. Sign in at `http://127.0.0.1:3000/login` with an email from
   `ALLOWED_EMAILS`.
3. If the Settings dialog opens, use Deployment URL
   `http://127.0.0.1:2024` and Assistant ID `agent`.

Every scenario starts a new chat unless it says otherwise: attachment
references age out of long conversations, and a fresh thread keeps the
expected answer easy to check.

## Generate the fixtures

The fixtures are binaries, so they are not committed. Generate them
locally:

```bash
node scripts/make-demo-fixtures.mjs
```

They are written to `demo-fixtures/` (git-ignored). Delete the directory
when you are done with the demo.

| File | What is inside | Scenario |
| --- | --- | --- |
| `invoice.png` | 900×500 invoice image, order marker `HERON-58`, total `1,284.50 EUR` | 1 |
| `quarterly-report.pdf` | 3 text pages (markers `ALPHA-11`, `BRAVO-27`, `CHARLIE-63`), 6.0 MB | 2 |
| `quarterly-report.docx` | heading, paragraph with marker `ZEBRA-731`, 2×3 table | 3 |
| `voice-message.wav` | synthesized speech, 16 kHz mono, ~12 s | 4 |
| `notes.md`, `long-notes.md`, `data.csv`, `data.json` | text fixtures with markers | 5 |
| `fake-notes.txt` | a 2×2 BMP bitmap renamed to `.txt` | 6 |

Speech synthesis uses the platform voice (SAPI on Windows, `say` on
macOS, `espeak` on Linux). If no voice is available, record a voice
note in the chat UI instead — the UI records `audio/webm`.

Expected answers below were captured from a real run. Model wording
varies; check the **markers** (numbers, tokens, sentences), not the
exact phrasing.

## Scenario 1 — Image

Attach `invoice.png` and send:

> What does this invoice say? Include the order marker and the total.

Expected: the agent calls `fetch_image` and answers with `HERON-58`,
`1,284.50 EUR` and the payment date `2026-12-01`.

## Scenario 2 — Large PDF with a page range

Attach `quarterly-report.pdf` (6.0 MB) and send:

> Summarize this PDF in one sentence.

Expected: the file is larger than the 5 MB full-processing threshold, so
`fetch_pdf` returns `page_selection_required` and the agent asks which
pages to read instead of downloading the whole document.

Then send a new message:

> Read pages 1-3.

Expected: the agent calls `fetch_pdf` with `pageRange` and answers with
the three quarters: 1,284 parcels to the northern region, two new depots
and twelve drivers, delivery time down by nine hours.

Notes:

- The page range must arrive in a **new user turn**; the tool refuses a
  range that the user never sent.
- The same flow triggers when a document has more pages than
  `PDF_MAX_PAGES` (50 by default), even if it is small.
- To exercise the flow with a small PDF, lower
  `PDF_LARGE_FILE_BYTES` in `apps/agent/.env` (for example `500000`)
  and restart the agent.

## Scenario 3 — DOCX (required)

Attach `quarterly-report.docx` and send:

> What is the reference token, and what revenue is listed for North?

Expected: the agent calls `fetch_docx` and answers `ZEBRA-731` and
`418,000`. Tables are flattened to cell text in reading order, so the
answer is plain text, not a table.

## Scenario 4 — Audio transcription

Attach `voice-message.wav` and send:

> Transcribe this recording verbatim.

Expected: the agent calls `fetch_audio` and the transcript contains the
opening "Hello", the phrase "voice transcription", and the closing
sentence about the brown fox and the lazy dog. A small ASR model may
drop or garble a word of synthetic speech (the captured run heard "There,
the brown fox..." instead of "The quick brown fox..."), so check those
markers rather than the exact wording.

Notes:

- A small ASR model may garble a few words of synthetic speech; the
  marker sentence is what matters.
- MP3 works the same way. Browser recordings (`audio/webm`,
  `audio/ogg`, `audio/mp4`) also work.
- A missing `AUDIO_TRANSCRIPTION_MODEL` produces a tool error, not an
  answer.

## Scenario 5 — Text-like files (MD is required)

Attach one file per message in the same thread, or use separate threads:

| File | Prompt | Expected |
| --- | --- | --- |
| `notes.md` | What is the marker token in this file? | `KOALA-19` |
| `long-notes.md` | Summarize this document. Did you read all of it? | An explicit statement that only 20,000 of 28,568 characters were read |
| `data.csv` | What are the parcels and revenue for North? | parcels `512`, revenue `418,000` |
| `data.json` | What is the marker and the total of all amounts? | marker `OTTER-77`, total `1604.5` |

Notes:

- `long-notes.md` is the truncation check: the agent must say the text
  was truncated instead of claiming it read everything. It may also try
  `ls`/`glob`/`read_file` to look for the file on its own filesystem —
  there is none, and that exploration is harmless.
- All four kinds share the `text` pipeline: validation is extension plus
  strict UTF-8, and the MIME type follows the extension.

## Scenario 6 — Rejected upload (negative)

Attach `fake-notes.txt` (a bitmap renamed to `.txt`).

Expected: the upload is rejected with `415 UNSUPPORTED_FILE_TYPE`; the
file never reaches storage and the agent never sees it.

Important nuance: the server trusts **bytes over the name**. A renamed
file that is a *supported* format is accepted under its real type — a
PNG renamed to `.txt` becomes an image attachment and `fetch_image` can
read it. The negative case needs a binary that is not a supported
format, which is why the fixture is a BMP.

## Extra checks worth running once

- **No session:** open `http://127.0.0.1:3000/api/files/<uuid>` in a
  private window — `401`, not file bytes.
- **Another allowlisted user:** sign in as the second email from
  `ALLOWED_EMAILS` and request the first user's file id — `404`, so the
  endpoint does not confirm the file exists.
- **Logout:** the header logout button clears the session and the app
  returns to `/login`.

## Troubleshooting

| Symptom | Cause and fix |
| --- | --- |
| Agent says it cannot read the attachment | `FETCH_FILE_ALLOWED_ORIGINS` must list the chat origin (`http://127.0.0.1:3000`) and the agent must reach `NEXT_PUBLIC_APP_ORIGIN`. Restart the agent (`npm --prefix apps/agent run start`, or `dev:agent` in the alternative setup) after editing `.env` |
| `401` from `/api/files/<id>` while the agent is reading | `AGENT_FILE_SERVICE_TOKEN` differs between `apps/web/.env.local` and `apps/agent/.env` |
| Login returns `CONFIG_ERROR` | `ALLOWED_EMAILS`, `DEMO_PASSWORD_HASH` or `AUTH_SECRET` is missing. In `.env` files the bcrypt hash must escape `$` as `\$` |
| Login returns `429` | Five failed attempts per email per 15 minutes; wait or use another allowlisted email |
| UI shows "Could not load assistant metadata … Failed to fetch" | The browser cannot reach the agent: its origin is missing from `AGENT_CORS_ORIGINS` (own server) or `apps/agent/langgraph.json` → `http.cors.allow_origins` (LangGraph Dev alternative), or the agent is not running on port 2024 |
| `415` for a file that looks supported | The bytes do not match the format. A `.docx` must be a real Word package, not a renamed ZIP or XLSX |
| `fetch_image` fails with "VISION_MODEL is not configured" | Set `VISION_MODEL` in `apps/agent/.env` |
| `fetch_audio` fails | `AUDIO_TRANSCRIPTION_MODEL` is required; the audio must be one of the supported formats |
| Upload fails on a hosted deployment only | Serverless request body limits are lower than local ones; public deployment is out of scope for the local SQLite MVP |

## Acceptance checklist

- [ ] 1. Image described with its marker and total.
- [ ] 2. Large PDF asks for pages, then answers from the selected range.
- [ ] 3. DOCX read with `fetch_docx`, heading and table content correct.
- [ ] 4. Audio transcribed with `fetch_audio`.
- [ ] 5. MD, CSV and JSON read with `fetch_text`; long text reported as truncated.
- [ ] 6. Renamed unsupported binary rejected with `415`.
- [ ] Extra: unauthenticated and cross-user file reads do not leak content.
