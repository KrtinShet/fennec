"use client";

import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { Message, MessageAttachment } from "@/types/chat";
import type { ExtendedThread, ThreadType, AgentType } from "@/types/chat";
import type { StreamingMessage } from "@/hooks/use-thread-stream";
import { apiClient } from "@/lib/client";
import { queryKeys } from "@/api/query-keys";

// ----------------------------------------------------------------------

export function useGetThreads(projectId: string, _workspaceId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: queryKeys.threads.list(projectId),
    queryFn: async () => {
      const res = await apiClient<{ data: ExtendedThread[] }>(
        `/api/projects/${projectId}/threads`,
      );
      return res.data;
    },
    enabled: !!projectId,
  });

  const memoizedValue = useMemo(
    () => ({
      threads: (data as ExtendedThread[]) ?? [],
      threadsLoading: isLoading,
      threadsError: error,
      threadsValidating: isRefetching,
      threadsEmpty: !isLoading && !data?.length,
    }),
    [data, error, isLoading, isRefetching],
  );

  return memoizedValue;
}

// ----------------------------------------------------------------------

export function useGetThread(threadId: string, projectId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: queryKeys.threads.detail(threadId),
    queryFn: async () => {
      const res = await apiClient<{ data: ExtendedThread }>(
        `/api/projects/${projectId}/threads/${threadId}`,
      );
      return res.data;
    },
    enabled: !!threadId && !!projectId,
  });

  const memoizedValue = useMemo(
    () => ({
      thread: data as ExtendedThread | undefined,
      threadLoading: isLoading,
      threadError: error,
      threadValidating: isRefetching,
    }),
    [data, error, isLoading, isRefetching],
  );

  return memoizedValue;
}

// ----------------------------------------------------------------------

export function useCreateThread(workspaceId: string, projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      title,
      type,
      agentType,
      agentModel,
      initialMessage,
    }: {
      title: string;
      type: ThreadType;
      agentType?: AgentType;
      agentModel?: string;
      initialMessage?: string;
    }) => {
      const res = await apiClient<{ data: ExtendedThread }>(
        `/api/projects/${projectId}/threads`,
        {
          method: "POST",
          body: JSON.stringify({
            title,
            type,
            workspaceId,
            agentType,
            agentModel,
          }),
        },
      );
      const thread = res.data;
      if (initialMessage) {
        await apiClient(`/api/threads/${thread.id}/messages`, {
          method: "POST",
          body: JSON.stringify({ content: initialMessage, role: "user" }),
        });
      }
      return thread.id;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.threads.list(projectId),
      });
    },
  });
}

// ----------------------------------------------------------------------

export function useGetMessages(threadId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: queryKeys.messages.list(threadId),
    queryFn: async () => {
      const res = await apiClient<{ data: Message[] }>(
        `/api/threads/${threadId}/messages`,
      );
      return res.data;
    },
    enabled: !!threadId,
  });

  const memoizedValue = useMemo(
    () => ({
      messages: (data as Message[]) ?? [],
      messagesLoading: isLoading,
      messagesError: error,
      messagesValidating: isRefetching,
      messagesEmpty: !isLoading && !data?.length,
    }),
    [data, error, isLoading, isRefetching],
  );

  return memoizedValue;
}

// ----------------------------------------------------------------------

/**
 * Unified hook that combines persisted messages from the server with
 * in-flight streaming messages from the React Query cache.
 * This is the single source of truth for thread message data.
 */
export function useThreadMessages(threadId: string) {
  const {
    messages,
    messagesLoading,
    messagesError,
    messagesValidating,
    messagesEmpty,
  } = useGetMessages(threadId);

  const { data: streamingMessages } = useQuery<StreamingMessage[]>({
    queryKey: queryKeys.messages.streaming(threadId),
    queryFn: () => [],
    enabled: !!threadId,
    // Never refetch — this is only populated via setQueryData from the stream hook
    staleTime: Infinity,
    gcTime: Infinity,
  });

  const memoizedValue = useMemo(
    () => ({
      messages,
      streamingMessages: streamingMessages ?? [],
      messagesLoading,
      messagesError,
      messagesValidating,
      messagesEmpty: messagesEmpty && !streamingMessages?.length,
      isStreaming: (streamingMessages?.length ?? 0) > 0,
    }),
    [
      messages,
      streamingMessages,
      messagesLoading,
      messagesError,
      messagesValidating,
      messagesEmpty,
    ],
  );

  return memoizedValue;
}

// ----------------------------------------------------------------------

export function useSendMessage(threadId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      content,
      attachments,
    }: {
      content: string;
      attachments?: MessageAttachment[];
      threadType?: ThreadType;
    }) => {
      await apiClient<{ data: Message }>(`/api/threads/${threadId}/messages`, {
        method: "POST",
        body: JSON.stringify({
          content,
          role: "user",
          attachments,
        }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.messages.list(threadId),
      });
    },
  });
}

// ----------------------------------------------------------------------

export function useUpdateThread(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      threadId,
      title,
      type,
      agentType,
      agentModel,
    }: {
      threadId: string;
      title?: string;
      type?: ThreadType;
      agentType?: AgentType;
      agentModel?: string;
    }) => {
      await apiClient(`/api/projects/${projectId}/threads/${threadId}`, {
        method: "PUT",
        body: JSON.stringify({ title, type, agentType, agentModel }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.threads.list(projectId),
      });
    },
  });
}

// ----------------------------------------------------------------------

export function useDeleteThread(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (threadId: string) => {
      await apiClient(`/api/projects/${projectId}/threads/${threadId}`, {
        method: "DELETE",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.threads.list(projectId),
      });
    },
  });
}

// ----------------------------------------------------------------------

export function useArchiveThread(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (threadId: string) => {
      await apiClient(
        `/api/projects/${projectId}/threads/${threadId}/archive`,
        {
          method: "POST",
        },
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.threads.list(projectId),
      });
    },
  });
}

// ----------------------------------------------------------------------

export function useDispatchMessage(threadId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ content }: { content: string }) => {
      const res = await apiClient<{
        data: {
          message: Message;
          turnId: string | null;
          queued: boolean;
        };
      }>(`/api/threads/${threadId}/dispatch`, {
        method: "POST",
        body: JSON.stringify({ content }),
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.messages.list(threadId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.threads.detail(threadId),
      });
    },
  });
}

// ----------------------------------------------------------------------

export function useCompleteThread() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (threadId: string) => {
      await apiClient(`/api/threads/${threadId}/complete`, {
        method: "POST",
      });
    },
    onSuccess: (_data, threadId) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.threads.detail(threadId),
      });
    },
  });
}

// ----------------------------------------------------------------------

export function useReopenThread() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (threadId: string) => {
      await apiClient(`/api/threads/${threadId}/reopen`, {
        method: "POST",
      });
    },
    onSuccess: (_data, threadId) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.threads.detail(threadId),
      });
    },
  });
}

// ----------------------------------------------------------------------

interface PullRequest {
  prNumber: number;
  title: string;
  state: "open" | "closed" | "merged";
  htmlUrl: string;
  draft?: boolean;
  diffStats?: {
    filesChanged: number;
    insertions: number;
    deletions: number;
  };
}

export function useGetPRForThread(threadId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: queryKeys.threads.pr(threadId),
    queryFn: async () => {
      const res = await apiClient<{ data: PullRequest | null }>(
        `/api/threads/${threadId}/pr`,
      );
      return res.data;
    },
    enabled: !!threadId,
  });

  const memoizedValue = useMemo(
    () => ({
      pr: data ?? null,
      prLoading: isLoading,
      prError: error,
      prValidating: isRefetching,
    }),
    [data, error, isLoading, isRefetching],
  );

  return memoizedValue;
}
