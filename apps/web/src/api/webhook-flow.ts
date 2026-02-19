"use client";

import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/client";
import { queryKeys } from "@/api/query-keys";

// ----------------------------------------------------------------------

interface WebhookFlowMapping {
  id: string;
  workspaceId: string;
  eventType: string;
  flowId: string;
  enabled: boolean;
  config: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

// ----------------------------------------------------------------------

export function useGetWebhookMappings(workspaceId: string) {
  const { data, isLoading, error, isRefetching, refetch } = useQuery({
    queryKey: queryKeys.webhookMappings.list(workspaceId),
    queryFn: async () => {
      const res = await apiClient<{ data: WebhookFlowMapping[] }>(
        `/api/workspaces/${workspaceId}/webhook-mappings`,
      );
      return res.data;
    },
    enabled: !!workspaceId,
  });

  const memoizedValue = useMemo(
    () => ({
      webhookMappings: (data as WebhookFlowMapping[]) ?? [],
      webhookMappingsLoading: isLoading,
      webhookMappingsError: error,
      webhookMappingsValidating: isRefetching,
      webhookMappingsEmpty: !isLoading && !data?.length,
      webhookMappingsRefetch: refetch,
    }),
    [data, error, isLoading, isRefetching, refetch],
  );

  return memoizedValue;
}

// ----------------------------------------------------------------------

export function useCreateWebhookMapping(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      eventType: string;
      flowId: string;
      enabled?: boolean;
      config?: Record<string, unknown>;
    }) => {
      const res = await apiClient<{ data: WebhookFlowMapping }>(
        `/api/workspaces/${workspaceId}/webhook-mappings`,
        {
          method: "POST",
          body: JSON.stringify(data),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.webhookMappings.list(workspaceId),
      });
    },
  });
}

// ----------------------------------------------------------------------

export function useUpdateWebhookMapping(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      mappingId,
      updates,
    }: {
      mappingId: string;
      updates: Partial<
        Pick<WebhookFlowMapping, "eventType" | "flowId" | "enabled" | "config">
      >;
    }) => {
      const res = await apiClient<{ data: WebhookFlowMapping }>(
        `/api/workspaces/${workspaceId}/webhook-mappings/${mappingId}`,
        {
          method: "PUT",
          body: JSON.stringify(updates),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.webhookMappings.list(workspaceId),
      });
    },
  });
}

// ----------------------------------------------------------------------

export function useDeleteWebhookMapping(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (mappingId: string) => {
      await apiClient<{ data: { success: boolean } }>(
        `/api/workspaces/${workspaceId}/webhook-mappings/${mappingId}`,
        { method: "DELETE" },
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.webhookMappings.list(workspaceId),
      });
    },
  });
}
