"use client";

import React from "react";
import { AlertCircle, Loader2, Mic, RotateCcw, Square, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDurationMs } from "@/lib/uploads/format";
import type {
  AudioRecorderError,
  AudioRecorderStatus,
} from "@/app/hooks/useAudioRecorder";

interface AudioRecorderPanelProps {
  status: AudioRecorderStatus;
  error: AudioRecorderError | null;
  elapsedMs: number;
  previewUrl: string | null;
  maxDurationMs: number;
  onStart: () => void;
  onStop: () => void;
  onCancel: () => void;
  onAttach: () => void;
  attachDisabled?: boolean;
}

export function AudioRecorderPanel({
  status,
  error,
  elapsedMs,
  previewUrl,
  maxDurationMs,
  onStart,
  onStop,
  onCancel,
  onAttach,
  attachDisabled,
}: AudioRecorderPanelProps) {
  if (status === "requesting") {
    return (
      <div className="flex items-center gap-2 border-b border-border px-[18px] py-3 text-sm text-tertiary">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>Requesting microphone access...</span>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="ml-auto"
          onClick={onCancel}
        >
          <X size={16} />
          <span>Cancel</span>
        </Button>
      </div>
    );
  }

  if (status === "recording") {
    return (
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-[18px] py-3 text-sm">
        <span className="flex items-center gap-2 font-medium text-destructive">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-destructive" />
          {formatDurationMs(elapsedMs)}
        </span>
        <span className="text-xs text-tertiary">
          max {formatDurationMs(maxDurationMs)}
        </span>
        <div className="ml-auto flex items-center gap-1">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={onCancel}
          >
            <X size={16} />
            <span>Cancel</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="destructive"
            onClick={onStop}
          >
            <Square size={14} />
            <span>Stop</span>
          </Button>
        </div>
      </div>
    );
  }

  if (status === "recorded") {
    return (
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-[18px] py-3 text-sm">
        {previewUrl ? (
          <audio
            controls
            src={previewUrl}
            className="min-w-0 flex-1"
            preload="metadata"
          >
            Your browser does not support audio playback.
          </audio>
        ) : (
          <span className="min-w-0 flex-1 truncate text-tertiary">
            Recording ready.
          </span>
        )}
        <span className="text-xs text-tertiary">
          {formatDurationMs(elapsedMs)}
        </span>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={onStart}
            aria-label="Re-record"
            title="Re-record"
          >
            <RotateCcw size={16} />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={onCancel}
            aria-label="Discard recording"
            title="Discard recording"
          >
            <X size={16} />
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={onAttach}
            disabled={attachDisabled}
          >
            <Mic size={16} />
            <span>Attach</span>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-border px-[18px] py-3 text-sm">
      <span className="flex min-w-0 items-center gap-2 text-destructive">
        <AlertCircle className="h-4 w-4 shrink-0" />
        <span className="truncate">
          {error?.message ?? "Recording is unavailable."}
        </span>
      </span>
      <div className="ml-auto flex items-center gap-1">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={onCancel}
        >
          <X size={16} />
          <span>Dismiss</span>
        </Button>
        {error?.code !== "unsupported" &&
          error?.code !== "insecure-context" && (
            <Button
              type="button"
              size="sm"
              onClick={onStart}
            >
              <Mic size={16} />
              <span>Try again</span>
            </Button>
          )}
      </div>
    </div>
  );
}
