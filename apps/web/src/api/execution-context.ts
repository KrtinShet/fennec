"use client";

import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { ExecutionContext } from "@/types/chat";
import { apiClient } from "@/lib/client";
import { queryKeys } from "@/api/query-keys";

// ----------------------------------------------------------------------

export function useGetExecutionContexts(conversationId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: queryKeys.executionContexts.list(conversationId),
    queryFn: async () => {
      const res = await apiClient<{ data: ExecutionContext[] }>(
        `/api/conversations/${conversationId}/execution-contexts`,
      );
      return res.data;
    },
    enabled: !!conversationId,
  });

  const memoizedValue = useMemo(
    () => ({
      executionContexts: (data as ExecutionContext[]) ?? [],
      executionContextsLoading: isLoading,
      executionContextsError: error,
      executionContextsValidating: isRefetching,
      executionContextsEmpty: !isLoading && !data?.length,
    }),
    [data, error, isLoading, isRefetching],
  );

  return memoizedValue;
}

// ----------------------------------------------------------------------

export function useGetExecutionContext(contextId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: queryKeys.executionContexts.detail(contextId),
    queryFn: async () => {
      const res = await apiClient<{ data: ExecutionContext }>(
        `/api/execution-contexts/${contextId}`,
      );
      return res.data;
    },
    enabled: !!contextId,
  });

  const memoizedValue = useMemo(
    () => ({
      executionContext: data as ExecutionContext | undefined,
      executionContextLoading: isLoading,
      executionContextError: error,
      executionContextValidating: isRefetching,
    }),
    [data, error, isLoading, isRefetching],
  );

  return memoizedValue;
}

// ----------------------------------------------------------------------

export function useCreateExecutionContext(conversationId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      role,
    }: {
      role?: "primary" | "parallel" | "background";
    } = {}) => {
      const res = await apiClient<{ data: ExecutionContext }>(
        `/api/conversations/${conversationId}/execution-contexts`,
        {
          method: "POST",
          body: JSON.stringify({ role }),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.executionContexts.list(conversationId),
      });
    },
  });
}
