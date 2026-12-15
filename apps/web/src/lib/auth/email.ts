/**
 * Emails are compared case-insensitively everywhere (allowlist, session,
 * file ownership), so normalize before any comparison or storage.
 */
export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

/**
 * Parses `ALLOWED_EMAILS` (comma-separated). Blank entries and duplicates are
 * dropped. An empty result means auth is not configured.
 */
export function parseAllowedEmails(raw: string | undefined): string[] {
  if (!raw) {
    return [];
  }

  const seen = new Set<string>();
  const emails: string[] = [];

  for (const entry of raw.split(",")) {
    const email = normalizeEmail(entry);
    if (!email || seen.has(email)) {
      continue;
    }

    seen.add(email);
    emails.push(email);
  }

  return emails;
}

/** Deliberately loose shape check; the allowlist is the real gate. */
export function isValidEmailFormat(value: string): boolean {
  return /^[^\s@]+@[^\s@]+$/.test(value);
}

export function isAllowedEmail(
  email: string,
  allowedEmails: string[]
): boolean {
  const normalized = normalizeEmail(email);
  return normalized.length > 0 && allowedEmails.includes(normalized);
}
