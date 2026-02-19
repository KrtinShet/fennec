"use client";

import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/client";
import { queryKeys } from "@/api/query-keys";

interface EnvVar {
  id: string;
  repositoryId: string;
  key: string;
  maskedValue: string;
  isSecret: boolean;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

export function useGetEnvVars(repositoryId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: queryKeys.envVars.list(repositoryId),
    queryFn: async () => {
      const res = await apiClient<{ data: EnvVar[] }>(
        `/api/repositories/${repositoryId}/env`,
      );
      return res.data;
    },
    enabled: !!repositoryId,
  });

  return useMemo(
    () => ({
      envVars: data ?? [],
      envVarsLoading: isLoading,
      envVarsError: error,
      envVarsValidating: isRefetching,
      envVarsEmpty: !isLoading && !data?.length,
    }),
    [data, error, isLoading, isRefetching],
  );
}

export function useCreateEnvVar() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      repositoryId: string;
      key: string;
      value: string;
      isSecret?: boolean;
      description?: string;
    }) => {
      const res = await apiClient<{ data: EnvVar }>(
        `/api/repositories/${data.repositoryId}/env`,
        {
          method: "POST",
          body: JSON.stringify(data),
        },
      );
      return res.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.envVars.list(variables.repositoryId),
      });
    },
  });
}

export function useUpdateEnvVar() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      id: string;
      repositoryId: string;
      value?: string;
      isSecret?: boolean;
      description?: string;
    }) => {
      const res = await apiClient<{ data: EnvVar }>(`/api/env/${data.id}`, {
        method: "PUT",
        body: JSON.stringify({
          value: data.value,
          isSecret: data.isSecret,
          description: data.description,
        }),
      });
      return res.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.envVars.list(variables.repositoryId),
      });
    },
  });
}

export function useDeleteEnvVar() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: { id: string; repositoryId: string }) => {
      await apiClient<{ data: null }>(`/api/env/${data.id}`, {
        method: "DELETE",
      });
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.envVars.list(variables.repositoryId),
      });
    },
  });
}
