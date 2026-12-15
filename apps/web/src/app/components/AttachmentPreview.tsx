"use client";

import React from "react";
import { AlertCircle, FileText, FileType, Loader2, Mic, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatFileSize } from "@/lib/uploads/format";
import {
  getAttachmentKindFromFilename,
  getAttachmentKindFromMime,
} from "@/lib/uploads/mime";
import type { AttachmentDraft } from "@/app/hooks/useAttachments";

interface AttachmentPreviewProps {
  draft: AttachmentDraft;
  onRemove: (localId: string) => void;
  onRetry: (localId: string) => void;
}

export function AttachmentPreview({
  draft,
  onRemove,
  onRetry,
}: AttachmentPreviewProps) {
  const kind =
    draft.attachment?.kind ??
    getAttachmentKindFromMime(draft.file.type) ??
    getAttachmentKindFromFilename(draft.file.name) ??
    "image";

  return (
    <div
      className={cn(
        "relative shrink-0 overflow-hidden rounded-md border border-border bg-sidebar",
        kind === "audio" ||
          kind === "pdf" ||
          kind === "document" ||
          kind === "text"
          ? "h-20 w-40"
          : "h-20 w-20"
      )}
      title={draft.error ?? draft.file.name}
    >
      {kind === "audio" ? (
        <div className="flex h-full w-full flex-col justify-center gap-1 px-2">
          <span className="flex items-center gap-1 text-xs font-medium text-primary">
            <Mic
              size={14}
              className="shrink-0"
            />
            <span className="truncate">{draft.file.name}</span>
          </span>
          <span className="text-[10px] text-tertiary">
            {formatFileSize(draft.file.size)}
          </span>
        </div>
      ) : kind === "pdf" || kind === "document" || kind === "text" ? (
        <div className="flex h-full w-full flex-col justify-center gap-1 px-2">
          <span className="flex items-center gap-1 text-xs font-medium text-primary">
            {kind === "text" ? (
              <FileType
                size={14}
                className="shrink-0"
              />
            ) : (
              <FileText
                size={14}
                className="shrink-0"
              />
            )}
            <span className="truncate">{draft.file.name}</span>
          </span>
          <span className="text-[10px] text-tertiary">
            {formatFileSize(draft.file.size)}
          </span>
        </div>
      ) : (
        <img
          src={draft.previewUrl}
          alt={draft.file.name}
          className="h-full w-full object-cover"
          draggable={false}
        />
      )}

      {draft.status === "uploading" && (
        <div className="absolute inset-0 flex items-center justify-center bg-background/60">
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
        </div>
      )}

      {draft.status === "error" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-background/90 p-1 text-center">
          <AlertCircle className="h-4 w-4 text-destructive" />
          <button
            type="button"
            onClick={() => onRetry(draft.localId)}
            className="text-[10px] font-medium underline"
          >
            Retry
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={() => onRemove(draft.localId)}
        className="absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/80"
        aria-label={`Remove ${draft.file.name}`}
      >
        <X size={12} />
      </button>
    </div>
  );
}
