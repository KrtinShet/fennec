"use client";

import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/client";
import { queryKeys } from "@/api/query-keys";

interface SetupScript {
  id: string;
  repositoryId: string;
  content: string;
  lastRunAt: string | null;
  lastExitCode: number | null;
  lastDurationMs: number | null;
  createdAt: string;
  updatedAt: string;
}

export function useGetSetupScript(repositoryId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: queryKeys.setupScripts.detail(repositoryId),
    queryFn: async () => {
      const res = await apiClient<{ data: SetupScript | null }>(
        `/api/repositories/${repositoryId}/setup-script`,
      );
      return res.data;
    },
    enabled: !!repositoryId,
  });

  return useMemo(
    () => ({
      setupScript: data ?? null,
      setupScriptLoading: isLoading,
      setupScriptError: error,
      setupScriptValidating: isRefetching,
      setupScriptEmpty: !isLoading && !data,
    }),
    [data, error, isLoading, isRefetching],
  );
}

export function useSaveSetupScript() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: { repositoryId: string; content: string }) => {
      const res = await apiClient<{ data: SetupScript }>(
        `/api/repositories/${data.repositoryId}/setup-script`,
        {
          method: "POST",
          body: JSON.stringify({ content: data.content }),
        },
      );
      return res.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.setupScripts.detail(variables.repositoryId),
      });
    },
  });
}

export function useDeleteSetupScript() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (repositoryId: string) => {
      await apiClient<{ data: null }>(
        `/api/repositories/${repositoryId}/setup-script`,
        { method: "DELETE" },
      );
    },
    onSuccess: (_data, repositoryId) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.setupScripts.detail(repositoryId),
      });
    },
  });
}
