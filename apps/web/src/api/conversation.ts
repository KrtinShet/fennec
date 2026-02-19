"use client";

import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type {
  Conversation,
  ConversationMessage,
  ConversationType,
  AgentType,
} from "@/types/chat";
import { apiClient } from "@/lib/client";
import { queryKeys } from "@/api/query-keys";

// ----------------------------------------------------------------------

export function useGetConversations(projectId: string, _workspaceId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: queryKeys.conversations.list(projectId),
    queryFn: async () => {
      const res = await apiClient<{ data: Conversation[] }>(
        `/api/projects/${projectId}/conversations`,
      );
      return res.data;
    },
    enabled: !!projectId,
  });

  const memoizedValue = useMemo(
    () => ({
      conversations: (data as Conversation[]) ?? [],
      conversationsLoading: isLoading,
      conversationsError: error,
      conversationsValidating: isRefetching,
      conversationsEmpty: !isLoading && !data?.length,
    }),
    [data, error, isLoading, isRefetching],
  );

  return memoizedValue;
}

// ----------------------------------------------------------------------

export function useGetConversation(conversationId: string, projectId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: queryKeys.conversations.detail(conversationId),
    queryFn: async () => {
      const res = await apiClient<{ data: Conversation }>(
        `/api/projects/${projectId}/conversations/${conversationId}`,
      );
      return res.data;
    },
    enabled: !!conversationId && !!projectId,
  });

  const memoizedValue = useMemo(
    () => ({
      conversation: data as Conversation | undefined,
      conversationLoading: isLoading,
      conversationError: error,
      conversationValidating: isRefetching,
    }),
    [data, error, isLoading, isRefetching],
  );

  return memoizedValue;
}

// ----------------------------------------------------------------------

export function useGetConversationMessages(conversationId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: queryKeys.conversations.messages(conversationId),
    queryFn: async () => {
      const res = await apiClient<{ data: ConversationMessage[] }>(
        `/api/conversations/${conversationId}/messages`,
      );
      return res.data;
    },
    enabled: !!conversationId,
  });

  const memoizedValue = useMemo(
    () => ({
      messages: (data as ConversationMessage[]) ?? [],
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

export function useCreateConversation(workspaceId: string, projectId: string) {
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
      type: ConversationType;
      agentType?: AgentType;
      agentModel?: string;
      initialMessage?: string;
    }) => {
      const res = await apiClient<{ data: Conversation }>(
        `/api/projects/${projectId}/conversations`,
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
      const conversation = res.data;
      if (initialMessage) {
        await apiClient(`/api/conversations/${conversation.id}/messages`, {
          method: "POST",
          body: JSON.stringify({ content: initialMessage, role: "user" }),
        });
      }
      return conversation.id;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.conversations.list(projectId),
      });
    },
  });
}

// ----------------------------------------------------------------------

export function useUpdateConversation(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      conversationId,
      title,
      type,
      agentType,
      agentModel,
    }: {
      conversationId: string;
      title?: string;
      type?: ConversationType;
      agentType?: AgentType;
      agentModel?: string;
    }) => {
      await apiClient(
        `/api/projects/${projectId}/conversations/${conversationId}`,
        {
          method: "PUT",
          body: JSON.stringify({ title, type, agentType, agentModel }),
        },
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.conversations.list(projectId),
      });
    },
  });
}

// ----------------------------------------------------------------------

export function useDeleteConversation(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (conversationId: string) => {
      await apiClient(
        `/api/projects/${projectId}/conversations/${conversationId}`,
        {
          method: "DELETE",
        },
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.conversations.list(projectId),
      });
    },
  });
}

// ----------------------------------------------------------------------

export function useDispatchConversationTurn(conversationId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ content }: { content: string }) => {
      const res = await apiClient<{
        data: {
          message: ConversationMessage;
          turnId: string | null;
          queued: boolean;
        };
      }>(`/api/conversations/${conversationId}/dispatch`, {
        method: "POST",
        body: JSON.stringify({ content }),
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.conversations.messages(conversationId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.conversations.detail(conversationId),
      });
    },
  });
}
