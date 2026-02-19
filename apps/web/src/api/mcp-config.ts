"use client";

import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/client";
import { queryKeys } from "@/api/query-keys";

interface McpServer {
  id: string;
  repositoryId: string;
  name: string;
  command: string;
  args: string[];
  env: Record<string, string>;
  transport: string;
  createdAt: string;
  updatedAt: string;
}

export function useGetMcpServers(repositoryId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: queryKeys.mcpServers.list(repositoryId),
    queryFn: async () => {
      const res = await apiClient<{ data: McpServer[] }>(
        `/api/repositories/${repositoryId}/mcp-servers`,
      );
      return res.data;
    },
    enabled: !!repositoryId,
  });

  return useMemo(
    () => ({
      mcpServers: data ?? [],
      mcpServersLoading: isLoading,
      mcpServersError: error,
      mcpServersValidating: isRefetching,
      mcpServersEmpty: !isLoading && !data?.length,
    }),
    [data, error, isLoading, isRefetching],
  );
}

export function useCreateMcpServer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      repositoryId: string;
      name: string;
      command: string;
      args?: string[];
      env?: Record<string, string>;
      transport?: string;
    }) => {
      const res = await apiClient<{ data: McpServer }>(
        `/api/repositories/${data.repositoryId}/mcp-servers`,
        {
          method: "POST",
          body: JSON.stringify(data),
        },
      );
      return res.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.mcpServers.list(variables.repositoryId),
      });
    },
  });
}

export function useUpdateMcpServer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      id: string;
      repositoryId: string;
      updates: Partial<{
        name: string;
        command: string;
        args: string[];
        env: Record<string, string>;
        transport: string;
      }>;
    }) => {
      const res = await apiClient<{ data: McpServer }>(
        `/api/mcp-servers/${data.id}`,
        {
          method: "PUT",
          body: JSON.stringify(data.updates),
        },
      );
      return res.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.mcpServers.list(variables.repositoryId),
      });
    },
  });
}

export function useDeleteMcpServer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: { id: string; repositoryId: string }) => {
      await apiClient<{ data: null }>(`/api/mcp-servers/${data.id}`, {
        method: "DELETE",
      });
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.mcpServers.list(variables.repositoryId),
      });
    },
  });
}
