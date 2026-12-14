export type TextDecodeErrorCode = "INVALID_ENCODING" | "BINARY_CONTENT";

/**
 * Raised when an uploaded plain-text attachment cannot be used as text.
 */
export class TextDecodeError extends Error {
  constructor(
    public readonly code: TextDecodeErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "TextDecodeError";
  }
}

/**
 * Strictly decodes a plain-text attachment.
 *
 * The chat app already validates that uploaded `.txt` files decode as UTF-8,
 * but the agent must not trust the transport. NUL bytes are treated as binary
 * content because a valid UTF-8 payload can still contain them.
 */
export function decodeTextAttachment(buffer: Buffer): string {
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    throw new TextDecodeError(
      "INVALID_ENCODING",
      "The attachment is not valid UTF-8 text.",
    );
  }

  if (text.includes("\u0000")) {
    throw new TextDecodeError(
      "BINARY_CONTENT",
      "The attachment contains binary data instead of plain text.",
    );
  }

  return text.startsWith("\uFEFF") ? text.slice(1) : text;
}

export interface TruncatedText {
  /** Text returned to the model, including the truncation marker. */
  text: string;
  /** Number of source characters returned before the marker. */
  chars: number;
  /** Number of characters in the decoded file. */
  totalChars: number;
  truncated: boolean;
}

const TRUNCATION_MARKER = (chars: number, totalChars: number) =>
  `\n\n[... truncated after ${chars} of ${totalChars} characters]`;

/**
 * Limits the text returned to the model.
 *
 * Counting and slicing by code point avoids splitting a surrogate pair (for
 * example an emoji) at the limit. The marker is part of `text` so the model
 * cannot assume it received the whole file.
 */
export function truncateText(text: string, maxChars: number): TruncatedText {
  const limit = Number.isFinite(maxChars)
    ? Math.max(0, Math.floor(maxChars))
    : 0;

  let totalChars = 0;
  let endIndex = 0;
  let truncated = false;

  for (const character of text) {
    if (totalChars < limit) {
      totalChars += 1;
      endIndex += character.length;
    } else {
      totalChars += 1;
      truncated = true;
    }
  }

  if (!truncated) {
    return { text, chars: totalChars, totalChars, truncated: false };
  }

  return {
    text: `${text.slice(0, endIndex)}${TRUNCATION_MARKER(limit, totalChars)}`,
    chars: limit,
    totalChars,
    truncated: true,
  };
}
