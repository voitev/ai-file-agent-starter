/**
 * UI-owned shapes for the optional model-profile picker.
 *
 * The agent remains the authority: this catalog only describes what the web
 * app is allowed to offer. `models` is reserved for a future provider catalog
 * and is deliberately not read by the MVP UI.
 */

export type ProfileCapability =
  | "chat"
  | "structured"
  | "vision"
  | "transcription";

export interface ModelProfileOption {
  id: string;
  label?: string;
  description?: string;
}

/** Reserved for the future provider-catalog iteration; not rendered in MVP. */
export interface ModelCatalogOption {
  id: string;
  provider: string;
  model: string;
  capabilities: ProfileCapability[];
}

export interface ModelProfileCatalog {
  schemaVersion: 1;
  profiles: ModelProfileOption[];
  models?: ModelCatalogOption[];
}

export interface ProfileCatalogSource {
  load(signal?: AbortSignal): Promise<ModelProfileCatalog>;
}

/**
 * The `custom` member is reserved for a future profile builder and is not
 * implemented in this MVP. The union keeps the wire adapter single-sourced.
 */
export type ProfileSelection =
  | { kind: "server-default" }
  | { kind: "named"; profileId: string };
