# Human-in-the-loop vocabulary agent

Status: **implemented and verified**

## Problem

The project had a single deep agent (`src/agent.ts`) with no approval gate. We needed a demo agent that

1. generates 10 topical words,
2. pauses for human approval using LangGraph's native interrupt,
3. translates the words to Russian only after approval, or regenerates the list when rejected.

## Approach

Use `createDeepAgent`'s built-in `interruptOn` option, which wires langchain's
`humanInTheLoopMiddleware` around a single tool call. The tool is `translate_words`; it is the only
step that requires approval, so the model can generate and display the list before the pause and the
translation never runs until the reviewer approves.

State persistence between interrupt and resume comes from a `MemorySaver` checkpointer plus a stable
`thread_id`.

## Todos

| id | title | depends on | status |
| --- | --- | --- | --- |
| add-translate-tool | Add `src/tools/translate.ts` with the `translate_words` tool | — | done |
| add-hitl-agent | Add `src/hitl-agent.ts` exporting the gated deep agent | add-translate-tool | done |
| register-graph | Add the `vocabulary-hitl` entry to `langgraph.json` | add-hitl-agent | done |
| add-demo-script | Add `src/hitl-demo.ts` demonstrating invoke + resume | add-hitl-agent | done |
| verify-demo | Run the demo for approve and reject, then `npm run dev` | add-demo-script | done |

## Files

| file | purpose |
| --- | --- |
| `src/tools/translate.ts` | `translate_words` tool + curated EN→RU dictionary + `normalizeWords` |
| `src/hitl-agent.ts` | `vocabularyAgent` — gated deep agent with `MemorySaver` |
| `src/hitl-demo.ts` | CLI demo of interrupt + resume (approve / reject) |
| `langgraph.json` | adds the `vocabulary-hitl` graph key, keeps `agent` |

## Design notes

- **Tool**: `translate_words({ words })` where `words` accepts either an array of strings or a
  delimiter-separated string — `normalizeWords` handles both because the model sometimes emitted a
  single space-separated string. The tool enforces exactly 10 words and returns a message telling the
  model to retry otherwise. Unknown words render as `(no translation)` instead of fabricated output.
- **Dictionary coverage**: animals, sea animals, fruits and citrus.
- **Interrupt config**:
  `interruptOn: { translate_words: { allowedDecisions: ["approve", "reject"], description } }`.
  The description renders the generated words so the reviewer sees the list in the interrupt payload.
- **System prompt** drives the workflow: pick a topic → produce exactly 10 words → call
  `translate_words` once with all ten (as a JSON array) → on rejection, use the reviewer message to
  build a new list → finally present EN→RU pairs.
- **Resume contract**: `HITLResponse` — `{ decisions: [{ type: "approve" }] }` or
  `{ decisions: [{ type: "reject", message }] }`.
- **Checkpointing**: `new MemorySaver()` is process-local. `langgraph dev` injects the server's own
  checkpointer in `getGraph`, so the graph works in Studio without local persistence.
- **Existing graph untouched**: `agent` keeps its entry in `langgraph.json`; the demo is a second
  graph, `vocabulary-hitl`.
- No new dependencies; `tsx` and the existing `dev` script are reused.

## Verification (actual results)

- `npx tsc --noEmit --module nodenext --moduleResolution nodenext --target es2023 --strict --skipLibCheck src/hitl-agent.ts src/hitl-demo.ts src/tools/translate.ts` → exit 0.
- `npx tsx src/hitl-demo.ts fruits` → interrupt listed 10 fruits, approval produced
  apple→яблоко … watermelon→арбуз.
- `npx tsx src/hitl-demo.ts animals --reject "Use sea animals only"` → first list rejected, second
  sea-animal list approved, all 10 translated.
- `npx tsx src/hitl-demo.ts fruits --reject "Only citrus fruits"` → citrus list approved, all 10
  translated.
- `npm run dev` → server registered both graphs: `agent` and `vocabulary-hitl`.
- Live API (`localhost:2024`): `POST /threads` + `POST /threads/{id}/runs/wait` returned
  `__interrupt__` with the 10 words; resuming with
  `{"command":{"resume":{"decisions":[{"type":"approve"}]}}}` returned the Russian table;
  reject-then-approve returned a new list and then translations.

## Usage

```bash
npx tsx src/hitl-demo.ts <topic> [--reject "<feedback>"]
npm run dev   # then open the vocabulary-hitl graph in Studio
```

## Risks

- Static dictionary limits translation coverage.
- `MemorySaver` does not survive process restarts in script usage.
- The gate also applies when the deep agent's general-purpose subagent invokes the tool.