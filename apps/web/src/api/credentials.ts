"use client";

import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/client";
import { queryKeys } from "@/api/query-keys";

interface Credential {
  id: string;
  workspaceId: string;
  provider: string;
  type: "api_key" | "oauth" | "platform";
  maskedValue: string | null;
  status: "valid" | "invalid" | "untested";
  lastValidatedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export function useGetCredentials(workspaceId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: queryKeys.credentials.list(workspaceId),
    queryFn: async () => {
      const res = await apiClient<{ data: Credential[] }>(
        `/api/workspaces/${workspaceId}/credentials`,
      );
      return res.data;
    },
    enabled: !!workspaceId,
  });

  return useMemo(
    () => ({
      credentials: data ?? [],
      credentialsLoading: isLoading,
      credentialsError: error,
      credentialsValidating: isRefetching,
      credentialsEmpty: !isLoading && !data?.length,
    }),
    [data, error, isLoading, isRefetching],
  );
}

export function useCreateCredential() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      workspaceId: string;
      provider: string;
      type: "api_key" | "oauth" | "platform";
      value?: string;
    }) => {
      const res = await apiClient<{ data: Credential }>(
        `/api/workspaces/${data.workspaceId}/credentials`,
        {
          method: "POST",
          body: JSON.stringify(data),
        },
      );
      return res.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.credentials.list(variables.workspaceId),
      });
    },
  });
}

export function useUpdateCredential() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      id: string;
      workspaceId: string;
      value?: string;
      type?: "api_key" | "oauth" | "platform";
    }) => {
      const res = await apiClient<{ data: Credential }>(
        `/api/credentials/${data.id}`,
        {
          method: "PUT",
          body: JSON.stringify({ value: data.value, type: data.type }),
        },
      );
      return res.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.credentials.list(variables.workspaceId),
      });
    },
  });
}

export function useDeleteCredential() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: { id: string; workspaceId: string }) => {
      await apiClient<{ data: null }>(`/api/credentials/${data.id}`, {
        method: "DELETE",
      });
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.credentials.list(variables.workspaceId),
      });
    },
  });
}
