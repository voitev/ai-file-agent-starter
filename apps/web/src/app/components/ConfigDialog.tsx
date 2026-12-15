"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  clearConfig,
  getDefaultConfig,
  type StandaloneConfig,
} from "@/lib/config";

interface ConfigDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (config: StandaloneConfig) => void;
  initialConfig?: StandaloneConfig;
}

export function ConfigDialog(props: ConfigDialogProps) {
  // Remount the form whenever the dialog opens so its state is initialized from
  // the latest config instead of being reset inside an effect.
  return (
    <ConfigDialogForm
      key={props.open ? "open" : "closed"}
      {...props}
    />
  );
}

function ConfigDialogForm({
  open,
  onOpenChange,
  onSave,
  initialConfig,
}: ConfigDialogProps) {
  const initial = initialConfig ?? getDefaultConfig();
  const [deploymentUrl, setDeploymentUrl] = useState(
    initial?.deploymentUrl || ""
  );
  const [assistantId, setAssistantId] = useState(initial?.assistantId || "");
  const [langsmithApiKey, setLangsmithApiKey] = useState(
    initial?.langsmithApiKey || ""
  );
  const [error, setError] = useState<string | null>(null);

  const handleSave = () => {
    const nextDeploymentUrl = deploymentUrl.trim();
    const nextAssistantId = assistantId.trim();
    const nextLangsmithApiKey = langsmithApiKey.trim();

    if (!nextDeploymentUrl || !nextAssistantId) {
      setError("Deployment URL and Assistant ID are required.");
      return;
    }

    try {
      const url = new URL(nextDeploymentUrl);
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        throw new Error("Unsupported protocol");
      }
    } catch {
      setError("Deployment URL must be a valid http(s) URL.");
      return;
    }

    setError(null);
    onSave({
      deploymentUrl: nextDeploymentUrl,
      assistantId: nextAssistantId,
      langsmithApiKey: nextLangsmithApiKey || undefined,
    });
    onOpenChange(false);
  };

  const handleReset = () => {
    clearConfig();
    const defaults = getDefaultConfig();
    setDeploymentUrl(defaults?.deploymentUrl ?? "");
    setAssistantId(defaults?.assistantId ?? "");
    setLangsmithApiKey(defaults?.langsmithApiKey ?? "");
    setError(null);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent className="sm:max-w-[525px]">
        <DialogHeader>
          <DialogTitle>Configuration</DialogTitle>
          <DialogDescription>
            Configure your LangGraph deployment settings. Values from{" "}
            <code>.env.local</code> are used as defaults; settings saved here
            are stored in this browser and take precedence.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="deploymentUrl">Deployment URL</Label>
            <Input
              id="deploymentUrl"
              placeholder="https://<deployment-url>"
              value={deploymentUrl}
              onChange={(e) => {
                setDeploymentUrl(e.target.value);
                setError(null);
              }}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="assistantId">Assistant ID</Label>
            <Input
              id="assistantId"
              placeholder="<assistant-id>"
              value={assistantId}
              onChange={(e) => {
                setAssistantId(e.target.value);
                setError(null);
              }}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="langsmithApiKey">
              LangSmith API Key{" "}
              <span className="text-muted-foreground">(Optional)</span>
            </Label>
            <Input
              id="langsmithApiKey"
              type="password"
              placeholder="lsv2_pt_..."
              value={langsmithApiKey}
              onChange={(e) => setLangsmithApiKey(e.target.value)}
            />
          </div>
        </div>
        {error && (
          <p
            role="alert"
            className="text-sm text-destructive"
          >
            {error}
          </p>
        )}
        <DialogFooter className="sm:justify-between">
          <Button
            type="button"
            variant="ghost"
            onClick={handleReset}
          >
            Reset to environment defaults
          </Button>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleSave}
            >
              Save
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
