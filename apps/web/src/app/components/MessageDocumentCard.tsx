"use client";

import React from "react";
import { FileText } from "lucide-react";
import { getAttachmentDisplayUrl } from "@/lib/uploads/attachments";
import { formatFileSize } from "@/lib/uploads/format";
import type { ChatAttachmentReference } from "@/lib/uploads/types";

interface MessageDocumentCardProps {
  attachment: ChatAttachmentReference;
}

export function MessageDocumentCard({ attachment }: MessageDocumentCardProps) {
  const src = getAttachmentDisplayUrl(attachment);

  return (
    <div className="flex min-w-0 items-center gap-2 rounded-md border border-border bg-sidebar p-2 text-xs">
      <FileText className="h-4 w-4 shrink-0 text-primary" />
      <span
        className="min-w-0 flex-1 truncate text-primary"
        title={attachment.filename}
      >
        {attachment.filename}
      </span>
      <span className="shrink-0 text-tertiary">
        {formatFileSize(attachment.size)}
      </span>
      {src ? (
        <a
          href={src}
          target="_blank"
          rel="noreferrer"
          className="shrink-0 font-medium text-primary underline"
        >
          Open
        </a>
      ) : (
        <span className="shrink-0 text-tertiary">Unavailable</span>
      )}
    </div>
  );
}
