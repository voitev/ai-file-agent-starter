"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { v4 as uuidv4 } from "uuid";
import { createAttachmentReferences } from "@/lib/uploads/attachments";
import { MAX_ATTACHMENTS_PER_MESSAGE } from "@/lib/uploads/constants";
import {
  uploadAttachment,
  UploadClientError,
  validateFileForUpload,
} from "@/lib/uploads/client";
import type {
  ChatAttachment,
  ChatAttachmentReference,
} from "@/lib/uploads/types";
import { getAppOrigin } from "@/lib/config";

export interface AttachmentDraft {
  localId: string;
  file: File;
  previewUrl: string;
  status: "uploading" | "ready" | "error";
  attachment?: ChatAttachment;
  error?: string;
  abortController?: AbortController;
}

function createLocalId(): string {
  return uuidv4();
}

export function useAttachments() {
  const [drafts, setDrafts] = useState<AttachmentDraft[]>([]);
  const draftsRef = useRef<AttachmentDraft[]>([]);

  useEffect(() => {
    draftsRef.current = drafts;
  }, [drafts]);

  useEffect(() => {
    return () => {
      for (const draft of draftsRef.current) {
        draft.abortController?.abort();
        URL.revokeObjectURL(draft.previewUrl);
      }
    };
  }, []);

  const startUpload = useCallback(async (localId: string, file: File) => {
    const controller = new AbortController();

    setDrafts((previous) =>
      previous.map((draft) =>
        draft.localId === localId
          ? {
              ...draft,
              status: "uploading",
              error: undefined,
              abortController: controller,
            }
          : draft
      )
    );

    try {
      const attachment = await uploadAttachment(file, controller.signal);
      if (controller.signal.aborted) {
        return;
      }

      setDrafts((previous) =>
        previous.map((draft) =>
          draft.localId === localId
            ? {
                ...draft,
                status: "ready",
                attachment,
                error: undefined,
                abortController: undefined,
              }
            : draft
        )
      );
    } catch (error) {
      if (controller.signal.aborted) {
        return;
      }

      const message =
        error instanceof UploadClientError
          ? error.message
          : "Failed to upload file.";

      setDrafts((previous) =>
        previous.map((draft) =>
          draft.localId === localId
            ? {
                ...draft,
                status: "error",
                error: message,
                abortController: undefined,
              }
            : draft
        )
      );
    }
  }, []);

  const addFiles = useCallback(
    (files: FileList | File[]) => {
      const incoming = Array.from(files);
      if (incoming.length === 0) {
        return;
      }

      const current = draftsRef.current;
      let remaining = MAX_ATTACHMENTS_PER_MESSAGE - current.length;

      if (remaining <= 0) {
        toast.error(
          `You can attach up to ${MAX_ATTACHMENTS_PER_MESSAGE} attachments.`
        );
        return;
      }

      const accepted: AttachmentDraft[] = [];

      for (const file of incoming) {
        if (remaining <= 0) {
          toast.error(
            `You can attach up to ${MAX_ATTACHMENTS_PER_MESSAGE} attachments.`
          );
          break;
        }

        const validationError = validateFileForUpload(file);
        if (validationError) {
          toast.error(`${file.name}: ${validationError}`);
          continue;
        }

        const duplicate =
          current.some(
            (draft) =>
              draft.file.name === file.name &&
              draft.file.size === file.size &&
              draft.file.lastModified === file.lastModified
          ) ||
          accepted.some(
            (draft) =>
              draft.file.name === file.name &&
              draft.file.size === file.size &&
              draft.file.lastModified === file.lastModified
          );

        if (duplicate) {
          toast.error(`${file.name} is already attached.`);
          continue;
        }

        accepted.push({
          localId: createLocalId(),
          file,
          previewUrl: URL.createObjectURL(file),
          status: "uploading",
        });
        remaining -= 1;
      }

      if (accepted.length === 0) {
        return;
      }

      const next = [...current, ...accepted];
      draftsRef.current = next;
      setDrafts(next);

      for (const draft of accepted) {
        void startUpload(draft.localId, draft.file);
      }
    },
    [startUpload]
  );

  const remove = useCallback((localId: string) => {
    const target = draftsRef.current.find((draft) => draft.localId === localId);
    if (!target) {
      return;
    }

    target.abortController?.abort();
    URL.revokeObjectURL(target.previewUrl);

    const next = draftsRef.current.filter((draft) => draft.localId !== localId);
    draftsRef.current = next;
    setDrafts(next);
  }, []);

  const retry = useCallback(
    (localId: string) => {
      const target = draftsRef.current.find(
        (draft) => draft.localId === localId
      );
      if (!target || target.status === "uploading") {
        return;
      }

      void startUpload(localId, target.file);
    },
    [startUpload]
  );

  const clear = useCallback(() => {
    for (const draft of draftsRef.current) {
      draft.abortController?.abort();
      URL.revokeObjectURL(draft.previewUrl);
    }

    draftsRef.current = [];
    setDrafts([]);
  }, []);

  const readyAttachments = useMemo(
    () =>
      drafts.flatMap((draft) =>
        draft.status === "ready" && draft.attachment ? [draft.attachment] : []
      ),
    [drafts]
  );

  const isUploading = drafts.some((draft) => draft.status === "uploading");
  const hasErrors = drafts.some((draft) => draft.status === "error");

  const toMessageReferences = useCallback((): ChatAttachmentReference[] => {
    return createAttachmentReferences(readyAttachments, getAppOrigin());
  }, [readyAttachments]);

  return {
    drafts,
    readyAttachments,
    isUploading,
    hasErrors,
    addFiles,
    remove,
    retry,
    clear,
    toMessageReferences,
  };
}
