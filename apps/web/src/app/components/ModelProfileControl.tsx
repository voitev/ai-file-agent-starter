"use client";

import { Lock } from "lucide-react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DEFAULT_PROFILE_SELECTION,
  SERVER_DEFAULT_LABEL,
  getProfileLabel,
} from "@/lib/model-profiles/selection";
import type {
  ModelProfileCatalog,
  ProfileSelection,
} from "@/lib/model-profiles/types";

const SERVER_DEFAULT_VALUE = "server-default";
const LOCK_HINT =
  "Model profile is fixed for this thread. Start a new thread to change it.";

export interface ModelProfileControlProps {
  catalog: ModelProfileCatalog;
  editable: boolean;
  selection?: ProfileSelection;
  lockedProfileId?: string;
  disabled?: boolean;
  onChange?: (selection: ProfileSelection) => void;
}

export function ModelProfileControl({
  catalog,
  editable,
  selection = DEFAULT_PROFILE_SELECTION,
  lockedProfileId,
  disabled = false,
  onChange,
}: ModelProfileControlProps) {
  if (catalog.profiles.length === 0) return null;

  if (!editable) {
    const lockedSelection: ProfileSelection = lockedProfileId
      ? { kind: "named", profileId: lockedProfileId }
      : DEFAULT_PROFILE_SELECTION;

    return (
      <span
        aria-label={LOCK_HINT}
        title={LOCK_HINT}
        className="inline-flex h-8 min-w-0 max-w-[12rem] items-center gap-1 truncate rounded-md border border-border bg-muted/40 px-2 text-xs text-muted-foreground"
      >
        <Lock
          aria-hidden="true"
          className="h-3 w-3 shrink-0"
        />
        <span className="truncate">
          {getProfileLabel(lockedSelection, catalog)}
        </span>
      </span>
    );
  }

  const value =
    selection.kind === "named" ? selection.profileId : SERVER_DEFAULT_VALUE;

  return (
    <Select
      value={value}
      disabled={disabled}
      onValueChange={(next) => {
        onChange?.(
          next === SERVER_DEFAULT_VALUE
            ? DEFAULT_PROFILE_SELECTION
            : { kind: "named", profileId: next }
        );
      }}
    >
      <SelectTrigger
        aria-label="Model profile"
        title={LOCK_HINT}
        className="h-8 w-auto min-w-[7rem] max-w-[12rem] gap-1 border-border bg-background px-2 text-xs text-primary hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent
        align="start"
        className="text-xs"
      >
        <SelectItem
          value={SERVER_DEFAULT_VALUE}
          title="Uses the agent's configured default profile (AGENT_MODEL_PROFILE or built-in default)."
        >
          {SERVER_DEFAULT_LABEL}
        </SelectItem>
        {catalog.profiles.map((profile) => (
          <SelectItem
            key={profile.id}
            value={profile.id}
            title={profile.description}
          >
            {profile.label?.trim() || profile.id}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

ModelProfileControl.displayName = "ModelProfileControl";
