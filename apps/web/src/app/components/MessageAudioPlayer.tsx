"use client";

import React, { useState } from "react";
import { AudioLines } from "lucide-react";
import { getAttachmentDisplayUrl } from "@/lib/uploads/attachments";
import { formatFileSize } from "@/lib/uploads/format";
import type { ChatAttachmentReference } from "@/lib/uploads/types";

interface MessageAudioPlayerProps {
  attachment: ChatAttachmentReference;
}

export function MessageAudioPlayer({ attachment }: MessageAudioPlayerProps) {
  const [failed, setFailed] = useState(false);
  const src = getAttachmentDisplayUrl(attachment);

  if (failed || !src) {
    return (
      <div className="flex items-center gap-2 rounded-md border border-border bg-sidebar p-2 text-xs text-tertiary">
        <AudioLines className="h-4 w-4 shrink-0" />
        <span className="min-w-0 truncate">{attachment.filename}</span>
        <span className="ml-auto shrink-0">Unavailable</span>
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-md border border-border bg-sidebar p-2">
      <div className="flex items-center gap-1.5 text-xs text-tertiary">
        <AudioLines className="h-3.5 w-3.5 shrink-0" />
        <span className="min-w-0 truncate">{attachment.filename}</span>
        <span className="ml-auto shrink-0">
          {formatFileSize(attachment.size)}
        </span>
      </div>
      <audio
        controls
        preload="metadata"
        src={src}
        className="w-full"
        onError={() => setFailed(true)}
      >
        Your browser does not support audio playback.
      </audio>
    </div>
  );
}
