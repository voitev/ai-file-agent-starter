import type { Message } from "@langchain/langgraph-sdk";
import {
  ATTACHMENT_REFERENCE_END,
  ATTACHMENT_REFERENCE_HINTS,
  ATTACHMENT_REFERENCE_START,
  MAX_ATTACHMENTS_PER_MESSAGE,
} from "./constants";
import { isSupportedMimeForKind, normalizeMimeType } from "./mime";
import type {
  ChatAttachment,
  ChatAttachmentReference,
  SupportedAttachmentMimeType,
} from "./types";

type MessageContent = Message["content"];
type ContentBlock = Exclude<MessageContent, string>[number];

function readTextFromBlock(block: ContentBlock): string {
  if (!block || typeof block !== "object") {
    return "";
  }

  const typed = block as { type?: string; text?: unknown };
  return typed.type === "text" && typeof typed.text === "string"
    ? typed.text
    : "";
}

function extractTextFromContent(content: MessageContent): string {
  if (typeof content === "string") {
    return content;
  }

  if (!Array.isArray(content)) {
    return "";
  }

  return content.map(readTextFromBlock).filter(Boolean).join("");
}

function normalizeAbsoluteUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

function normalizeAttachmentUrl(value: string): string | null {
  if (value.startsWith("/api/files/")) {
    return value;
  }

  return normalizeAbsoluteUrl(value);
}

function normalizeAttachmentReference(
  value: unknown
): ChatAttachmentReference | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const record = value as Record<string, unknown>;
  const id = record.id;
  const kind = record.kind;
  const filename = record.filename;
  const mimeType = record.mimeType;
  const size = record.size;
  const url = record.url;
  const fetchUrl = record.fetchUrl;
  const createdAt = record.createdAt;

  if (
    typeof id !== "string" ||
    id.length === 0 ||
    (kind !== "image" &&
      kind !== "audio" &&
      kind !== "pdf" &&
      kind !== "document" &&
      kind !== "text") ||
    typeof filename !== "string" ||
    filename.length === 0 ||
    typeof mimeType !== "string" ||
    !isSupportedMimeForKind(kind, mimeType) ||
    typeof size !== "number" ||
    !Number.isFinite(size) ||
    size < 0 ||
    typeof url !== "string"
  ) {
    return null;
  }

  const safeUrl = normalizeAttachmentUrl(url);
  if (!safeUrl) {
    return null;
  }

  const safeFetchUrl =
    typeof fetchUrl === "string" ? normalizeAbsoluteUrl(fetchUrl) : null;

  return {
    id,
    kind,
    filename,
    mimeType: normalizeMimeType(mimeType) as SupportedAttachmentMimeType,
    size,
    url: safeUrl,
    fetchUrl: safeFetchUrl ?? normalizeAbsoluteUrl(safeUrl) ?? "",
    createdAt: typeof createdAt === "string" ? createdAt : "",
  };
}

export function normalizeAttachmentReferences(
  value: unknown
): ChatAttachmentReference[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const seen = new Set<string>();
  const result: ChatAttachmentReference[] = [];

  for (const item of value) {
    const attachment = normalizeAttachmentReference(item);
    if (!attachment || seen.has(attachment.id)) {
      continue;
    }

    seen.add(attachment.id);
    result.push(attachment);

    if (result.length >= MAX_ATTACHMENTS_PER_MESSAGE) {
      break;
    }
  }

  return result;
}

export function toAbsoluteAttachmentUrl(url: string, origin: string): string {
  try {
    return new URL(url, origin).toString();
  } catch {
    return url;
  }
}

/**
 * Returns the URL the chat UI should use to render the attachment. Local
 * uploads are served by this app; other URLs come from the message payload.
 */
export function getAttachmentDisplayUrl(
  attachment: ChatAttachmentReference
): string {
  if (attachment.url.startsWith("/api/files/")) {
    return attachment.url;
  }

  return attachment.fetchUrl || attachment.url;
}

export function createAttachmentReferences(
  attachments: ChatAttachment[],
  origin: string
): ChatAttachmentReference[] {
  return attachments.map((attachment) => ({
    ...attachment,
    fetchUrl: toAbsoluteAttachmentUrl(attachment.url, origin),
  }));
}

export function buildAttachmentReferenceText(
  attachments: ChatAttachmentReference[]
): string {
  const hints = Array.from(
    new Set(
      attachments.map(
        (attachment) => ATTACHMENT_REFERENCE_HINTS[attachment.kind]
      )
    )
  );

  const payload = {
    attachments,
    hint: hints.join(" "),
  };

  return `${ATTACHMENT_REFERENCE_START}${JSON.stringify(
    payload
  )}${ATTACHMENT_REFERENCE_END}`;
}

/**
 * Builds the human message content. Text-only messages keep the existing
 * string content; image messages add a reference text block and never add
 * `image_url` blocks.
 */
export function buildHumanMessageContent(
  text: string,
  attachments?: ChatAttachmentReference[]
): Message["content"] {
  const messageText = text.trim();
  const hasAttachments = Boolean(attachments && attachments.length > 0);

  if (!hasAttachments) {
    return messageText;
  }

  return [
    ...(messageText ? [{ type: "text" as const, text: messageText }] : []),
    {
      type: "text" as const,
      text: buildAttachmentReferenceText(attachments ?? []),
    },
  ];
}

export function parseAttachmentReferenceText(
  text: string
): ChatAttachmentReference[] {
  const start = text.indexOf(ATTACHMENT_REFERENCE_START);
  if (start === -1) {
    return [];
  }

  const jsonStart = start + ATTACHMENT_REFERENCE_START.length;
  const end = text.indexOf(ATTACHMENT_REFERENCE_END, jsonStart);
  if (end === -1) {
    return [];
  }

  try {
    const parsed = JSON.parse(text.slice(jsonStart, end)) as unknown;
    if (!parsed || typeof parsed !== "object") {
      return [];
    }

    const attachments = (parsed as { attachments?: unknown }).attachments;
    return normalizeAttachmentReferences(attachments);
  } catch {
    return [];
  }
}

export function extractAttachmentReferencesFromMessage(
  message: Message
): ChatAttachmentReference[] {
  if (message.type !== "human") {
    return [];
  }

  const fromMetadata = normalizeAttachmentReferences(
    message.additional_kwargs?.attachments
  );

  if (fromMetadata.length > 0) {
    return fromMetadata;
  }

  return parseAttachmentReferenceText(extractTextFromContent(message.content));
}

/**
 * Returns only user-facing text. The attachment reference block is hidden from
 * the chat bubble but remains visible to the model.
 */
export function getDisplayTextFromMessageContent(
  content: MessageContent
): string {
  return extractTextFromContent(content)
    .replace(
      new RegExp(
        `${escapeRegExp(ATTACHMENT_REFERENCE_START)}[\\s\\S]*?${escapeRegExp(
          ATTACHMENT_REFERENCE_END
        )}`,
        "g"
      ),
      ""
    )
    .trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
