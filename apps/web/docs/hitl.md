# HITL and Tool Approvals

Human-in-the-loop (HITL) approvals are implemented by LangGraph interrupts around tool
calls. The UI renders an approval card and resumes the graph with the user's decision.

## Interrupt payload

When the graph pauses for approval, the interrupt value contains:

```json
{
  "actionRequests": [
    {
      "name": "save_note",
      "args": {
        "title": "Weekly summary",
        "body": "Two depots opened."
      },
      "description": "Confirm before the note is written."
    }
  ],
  "reviewConfigs": [
    {
      "actionName": "save_note",
      "allowedDecisions": ["approve", "edit", "reject"]
    }
  ]
}
```

The fields are camelCase. `ChatInterface` builds maps by tool name (`actionRequests`)
and action name (`reviewConfigs`). `ToolApprovalInterrupt` renders the card for the
matching tool call.

## Resuming

Resume an interrupt only with:

```ts
stream.submit(null, { command: { resume: value } });
```

The UI calls this through `resumeInterrupt()` in `src/app/hooks/useChat.ts`.

## Decisions

### Approve

```ts
{
  decisions: [{ type: "approve" }];
}
```

The tool runs with the original arguments.

### Reject

```ts
{
  decisions: [{ type: "reject", message: "No, the title is wrong." }];
}
```

The tool does not run. The model receives the rejection message as a tool result and
continues the conversation.

### Edit

```ts
{
  decisions: [
    {
      type: "edit",
      editedAction: {
        name: "save_note",
        args: {
          title: "Weekly summary (edited)",
          body: "Two depots opened in the south.",
        },
      },
    },
  ];
}
```

Use camelCase `editedAction`, not `edited_action`. With the installed LangChain SDK,
snake_case is not accepted. This was a real bug; do not revert it without checking the
installed version.

## UI behavior

- The approval card shows the tool name, arguments, and an optional description.
- **Approve** submits an approve decision.
- **Edit** opens an editable JSON form for the tool arguments and submits an edit
  decision.
- **Reject** asks for an optional message and submits a reject decision.
- The card is disabled while the stream is loading.

## Limitations

- Action requests are matched to tool calls by **tool name**, not `tool_call_id`.
  Duplicate same-name tool calls in one interrupt are ambiguous.
- The current UI does not expose the `respond` decision, even if the backend allows it.
- Approval cards are shown only for the last message in a thread.
- A paused request without a final assistant message has no usage summary;
  errors are shown by the stream error banner, not in the summary.

## Example scenario

The UI is generic: it renders an approval card for whatever tool a graph gates with
`interruptOn` and sends the user's decision back through `resumeInterrupt`.

The reference agent in the starter monorepo (`apps/agent`) does not gate any tool, so a
fresh checkout shows the chat without approval cards. To try the flow, gate a tool in
your own graph with `interruptOn` and return `actionRequests` / `reviewConfigs` as shown
above; the approval card appears automatically.

See [backend-contract.md](backend-contract.md) for the payload shape and the starter
repository's demo scenarios for end-to-end checks.

## Related docs

- [Architecture](architecture.md)
- [Backend contract](backend-contract.md)
