"use client";

import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/client";
import { queryKeys } from "@/api/query-keys";

// ----------------------------------------------------------------------

interface Integration {
  id: string;
  workspaceId: string;
  type: string;
  name: string;
  config: Record<string, unknown>;
  status: "active" | "inactive" | "error";
  lastError: string | null;
  lastUsedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

// ----------------------------------------------------------------------

export function useGetIntegrations(workspaceId: string) {
  const { data, isLoading, error, isRefetching, refetch } = useQuery({
    queryKey: queryKeys.integrations.list(workspaceId),
    queryFn: async () => {
      const res = await apiClient<{ data: Integration[] }>(
        `/api/workspaces/${workspaceId}/integrations`,
      );
      return res.data;
    },
    enabled: !!workspaceId,
  });

  const memoizedValue = useMemo(
    () => ({
      integrations: (data as Integration[]) ?? [],
      integrationsLoading: isLoading,
      integrationsError: error,
      integrationsValidating: isRefetching,
      integrationsEmpty: !isLoading && !data?.length,
      integrationsRefetch: refetch,
    }),
    [data, error, isLoading, isRefetching, refetch],
  );

  return memoizedValue;
}

// ----------------------------------------------------------------------

export function useCreateIntegration(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      type: string;
      name: string;
      config: Record<string, unknown>;
    }) => {
      const res = await apiClient<{ data: Integration }>(
        `/api/workspaces/${workspaceId}/integrations`,
        {
          method: "POST",
          body: JSON.stringify(data),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.integrations.list(workspaceId),
      });
    },
  });
}

// ----------------------------------------------------------------------

export function useUpdateIntegration(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      integrationId,
      updates,
    }: {
      integrationId: string;
      updates: Partial<Pick<Integration, "name" | "config" | "status">>;
    }) => {
      const res = await apiClient<{ data: Integration }>(
        `/api/workspaces/${workspaceId}/integrations/${integrationId}`,
        {
          method: "PUT",
          body: JSON.stringify(updates),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.integrations.list(workspaceId),
      });
    },
  });
}

// ----------------------------------------------------------------------

export function useDeleteIntegration(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (integrationId: string) => {
      await apiClient<{ data: { success: boolean } }>(
        `/api/workspaces/${workspaceId}/integrations/${integrationId}`,
        { method: "DELETE" },
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.integrations.list(workspaceId),
      });
    },
  });
}

// ----------------------------------------------------------------------

export function useTestIntegration(workspaceId: string) {
  return useMutation({
    mutationFn: async (integrationId: string) => {
      const res = await apiClient<{ data: { success: boolean } }>(
        `/api/workspaces/${workspaceId}/integrations/${integrationId}/test`,
        { method: "POST" },
      );
      return res.data;
    },
  });
}
