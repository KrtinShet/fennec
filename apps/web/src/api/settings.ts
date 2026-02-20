"use client";

import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/client";
import { queryKeys } from "@/api/query-keys";

interface WorkspaceSetting {
  id: string;
  workspaceId: string;
  key: string;
  value: unknown;
  createdAt: string;
  updatedAt: string;
}

export function useGetSettings(workspaceId: string) {
  const { data, isLoading, error } = useQuery({
    queryKey: queryKeys.settings.list(workspaceId),
    queryFn: async () => {
      const res = await apiClient<{ data: Record<string, unknown> }>(
        `/api/workspaces/${workspaceId}/settings`,
      );
      return res.data;
    },
    enabled: !!workspaceId,
  });

  return useMemo(
    () => ({
      settings: data ?? {},
      settingsLoading: isLoading,
      settingsError: error,
    }),
    [data, isLoading, error],
  );
}

export function useUpdateSetting() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      workspaceId: string;
      key: string;
      value: unknown;
    }) => {
      const res = await apiClient<{ data: WorkspaceSetting }>(
        `/api/workspaces/${data.workspaceId}/settings/${data.key}`,
        {
          method: "PUT",
          body: JSON.stringify({ value: data.value }),
        },
      );
      return res.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.settings.list(variables.workspaceId),
      });
    },
  });
}
