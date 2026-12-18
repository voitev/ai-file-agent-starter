"use client";

import { useCallback } from "react";
import { useStream } from "@langchain/langgraph-sdk/react";
import { type Message, type Assistant } from "@langchain/langgraph-sdk";
import { v4 as uuidv4 } from "uuid";
import type { UseStreamThread } from "@langchain/langgraph-sdk/react";
import type { TodoItem } from "@/app/types/types";
import type { ChatAttachmentReference } from "@/lib/uploads/types";
import type { ResolvedModelsLike } from "@/lib/usage-summary";
import { selectionToSubmitContext } from "@/lib/model-profiles/selection";
import type { ProfileSelection } from "@/lib/model-profiles/types";
import { buildHumanMessageContent } from "@/lib/uploads/attachments";
import { useClient } from "@/providers/client-context";
import { useQueryState } from "nuqs";
import { getErrorMessage } from "@/lib/errors";

export type StateType = {
  messages: Message[];
  todos: TodoItem[];
  files: Record<string, string>;
  ui?: any;
  /** Already persisted by the agent; declared here for the model label only. */
  resolvedModels?: ResolvedModelsLike;
  /** Persisted by the agent on the first run of a thread. */
  profileId?: string;
};

export function useChat({
  activeAssistant,
  onHistoryRevalidate,
  thread,
}: {
  activeAssistant: Assistant | null;
  onHistoryRevalidate?: () => void;
  thread?: UseStreamThread<StateType>;
}) {
  const [threadId, setThreadId] = useQueryState("threadId");
  const client = useClient();

  const stream = useStream<StateType>({
    assistantId: activeAssistant?.assistant_id || "",
    client: client ?? undefined,
    reconnectOnMount: true,
    threadId: threadId ?? null,
    onThreadId: setThreadId,
    defaultHeaders: { "x-auth-scheme": "langsmith" },
    // Enable fetching state history when switching to existing threads
    fetchStateHistory: true,
    // Revalidate thread list when stream finishes, errors, or creates new thread
    onFinish: onHistoryRevalidate,
    onError: onHistoryRevalidate,
    onCreated: onHistoryRevalidate,
    thread,
  });
  const sendMessage = useCallback(
    (
      text: string,
      attachments?: ChatAttachmentReference[],
      selection?: ProfileSelection
    ) => {
      const hasAttachments = Boolean(attachments && attachments.length > 0);

      const content = buildHumanMessageContent(text, attachments);

      const newMessage: Message = {
        id: uuidv4(),
        type: "human",
        content,
        ...(hasAttachments ? { additional_kwargs: { attachments } } : {}),
      };

      // The agent binds a profile on the first run and rejects changes later.
      // Sending context only while no profile is persisted also keeps HITL
      // resumes and follow-up messages on the thread's existing profile.
      const context = stream.values.profileId
        ? undefined
        : selectionToSubmitContext(selection);

      stream.submit(
        { messages: [newMessage] },
        {
          ...(context ? { context } : {}),
          optimisticValues: (prev) => ({
            messages: [...(prev.messages ?? []), newMessage],
          }),
          config: { ...(activeAssistant?.config ?? {}), recursion_limit: 100 },
        }
      );
      // Update thread list immediately when sending a message
      onHistoryRevalidate?.();
    },
    [stream, activeAssistant?.config, onHistoryRevalidate]
  );

  const setFiles = useCallback(
    async (files: Record<string, string>) => {
      if (!threadId) return;
      // TODO: missing a way how to revalidate the internal state
      // I think we do want to have the ability to externally manage the state
      await client.threads.updateState(threadId, { values: { files } });
    },
    [client, threadId]
  );

  const resumeInterrupt = useCallback(
    (value: any) => {
      stream.submit(null, { command: { resume: value } });
      // Update thread list when resuming from interrupt
      onHistoryRevalidate?.();
    },
    [stream, onHistoryRevalidate]
  );

  const stopStream = useCallback(() => {
    stream.stop();
  }, [stream]);

  return {
    stream,
    todos: stream.values.todos ?? [],
    files: stream.values.files ?? {},
    ui: stream.values.ui,
    profileId: stream.values.profileId,
    threadId,
    setFiles,
    messages: stream.messages,
    isLoading: stream.isLoading,
    isThreadLoading: stream.isThreadLoading,
    error: stream.error ? getErrorMessage(stream.error) : null,
    interrupt: stream.interrupt,
    getMessagesMetadata: stream.getMessagesMetadata,
    sendMessage,
    stopStream,
    resumeInterrupt,
  };
}
