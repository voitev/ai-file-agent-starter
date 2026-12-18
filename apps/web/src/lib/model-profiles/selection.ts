import type { ModelProfileCatalog, ProfileSelection } from "./types";

export const DEFAULT_PROFILE_SELECTION: ProfileSelection = {
  kind: "server-default",
};

export const SERVER_DEFAULT_LABEL = "Default (server)";

/**
 * Single adapter from a UI selection to the agent wire format. `undefined`
 * means "do not send context", which leaves the agent env/default precedence
 * untouched.
 */
export function selectionToSubmitContext(
  selection: ProfileSelection | undefined
): { requestedProfile: string } | undefined {
  if (!selection || selection.kind === "server-default") return undefined;

  const profileId = selection.profileId.trim();
  return profileId ? { requestedProfile: profileId } : undefined;
}

export function getProfileLabel(
  selection: ProfileSelection | undefined,
  catalog: ModelProfileCatalog
): string {
  if (!selection || selection.kind === "server-default") {
    return SERVER_DEFAULT_LABEL;
  }

  const profileId = selection.profileId.trim();
  if (!profileId) return SERVER_DEFAULT_LABEL;

  const option = catalog.profiles.find((item) => item.id === profileId);
  return option?.label?.trim() || profileId;
}
