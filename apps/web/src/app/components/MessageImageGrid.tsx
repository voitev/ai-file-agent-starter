"use client";

import React, { useState } from "react";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { getAttachmentDisplayUrl } from "@/lib/uploads/attachments";
import type { ChatAttachmentReference } from "@/lib/uploads/types";

interface MessageImageProps {
  attachment: ChatAttachmentReference;
}

function MessageImage({ attachment }: MessageImageProps) {
  const [failed, setFailed] = useState(false);
  const src = getAttachmentDisplayUrl(attachment);

  if (failed || !src) {
    return (
      <div className="flex min-h-24 flex-col items-center justify-center gap-1 rounded-md border border-border bg-sidebar p-3 text-xs text-tertiary">
        <ImageOff className="h-4 w-4" />
        <span className="max-w-full truncate">{attachment.filename}</span>
      </div>
    );
  }

  return (
    <a
      href={src}
      target="_blank"
      rel="noreferrer"
      className="block min-w-0"
      title={attachment.filename}
    >
      <img
        src={src}
        alt={attachment.filename}
        className="max-h-64 w-full rounded-md bg-sidebar object-contain"
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
      />
    </a>
  );
}

interface MessageImageGridProps {
  attachments: ChatAttachmentReference[];
}

export function MessageImageGrid({ attachments }: MessageImageGridProps) {
  if (attachments.length === 0) {
    return null;
  }

  return (
    <div
      className={cn(
        "grid gap-1",
        attachments.length > 1 ? "grid-cols-2" : "grid-cols-1"
      )}
    >
      {attachments.map((attachment) => (
        <MessageImage
          key={attachment.id}
          attachment={attachment}
        />
      ))}
    </div>
  );
}
