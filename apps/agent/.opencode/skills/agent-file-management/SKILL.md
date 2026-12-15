---
name: agent-file-management
description: Design and implement secure file upload, file references, agent filesystem access, local storage adapters, and future cloud storage integration.
---

# Agent File Management

## Purpose

Keep file transport, storage, authorization, and agent access modular and secure.

## Project direction

The application needs file uploads and agent access to uploaded files. File handling must be separated from agent business logic through an integration layer, wrapper, or middleware.

For local development, a filesystem/local-storage implementation may emulate storage. The architecture should allow replacing it with Supabase Storage or another provider later.

Prefer passing file references and metadata, or controlled file-access mechanisms, rather than coupling the agent directly to frontend upload details.

## Architecture

Separate these responsibilities:

1. Upload transport and request handling.
2. File validation and metadata extraction.
3. Storage provider interface.
4. Local filesystem adapter.
5. Future cloud storage adapter (for example, Supabase Storage).
6. Authorization and ownership checks.
7. Agent-facing file reference/access tools.
8. Cleanup and lifecycle management.

Do not assume the exact directory layout or storage API. Inspect the repository and existing implementation first.

## Security requirements

- Treat filenames, MIME types, extensions, sizes, and file contents as untrusted.
- Enforce configured size limits and allowed file types.
- Generate storage keys server-side; never trust a client-supplied path as a destination.
- Prevent path traversal and symlink escape. Resolve and verify paths remain inside the configured storage root.
- Keep the agent restricted to an explicitly configured workspace or file scope. Do not expose the project root, source code, environment files, or arbitrary host paths.
- Check user/thread ownership before reading, downloading, modifying, or deleting a file.
- Do not expose local absolute paths or storage credentials to the model or client.
- Avoid logging file contents, secrets, or sensitive metadata.
- Define cleanup behavior for abandoned uploads and temporary files.

## File references

Use stable opaque references rather than exposing physical storage paths. Keep metadata minimal and explicit, such as a file ID, display name, content type, size, and status when those fields are needed.

Resolve references through a trusted server-side storage service. The agent should not be able to invent a reference and gain access to an unrelated file.

## Storage abstraction

- Define the smallest interface required by current use cases.
- Implement the local adapter first if that is the current development target.
- Keep provider-specific operations inside adapters.
- Avoid premature abstractions for features that do not exist yet.
- Preserve a clear migration path to Supabase Storage without pretending the local adapter provides cloud durability or multi-instance consistency.

## Testing

Cover allowed and rejected file types, size limits, path traversal attempts, unauthorized references, missing files, storage failures, and adapter behavior. Test that agent access is confined to its assigned workspace.

## References

- https://docs.langchain.com/oss/javascript/deepagents/backends
- https://supabase.com/docs/guides/storage
