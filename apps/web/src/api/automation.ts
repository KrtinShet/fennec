"use client";

import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/client";
import { queryKeys } from "@/api/query-keys";

interface Automation {
  id: string;
  workspaceId: string;
  name: string;
  description: string | null;
  triggerType: "cron" | "pr_event" | "github_mention" | "manual";
  triggerConfig: Record<string, unknown>;
  actionType: "create_thread" | "run_task" | "send_notification";
  actionConfig: Record<string, unknown>;
  enabled: boolean;
  nextRunAt: string | null;
  lastRunAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export function useGetAutomations(workspaceId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: queryKeys.automations.list(workspaceId),
    queryFn: async () => {
      const res = await apiClient<{ data: Automation[] }>(
        `/api/workspaces/${workspaceId}/automations`,
      );
      return res.data;
    },
    enabled: !!workspaceId,
  });

  return useMemo(
    () => ({
      automations: data ?? [],
      automationsLoading: isLoading,
      automationsError: error,
      automationsValidating: isRefetching,
      automationsEmpty: !isLoading && !data?.length,
    }),
    [data, error, isLoading, isRefetching],
  );
}

export function useGetAutomation(automationId: string, workspaceId: string) {
  const { data, isLoading, error } = useQuery({
    queryKey: queryKeys.automations.detail(automationId),
    queryFn: async () => {
      const res = await apiClient<{ data: Automation }>(
        `/api/workspaces/${workspaceId}/automations/${automationId}`,
      );
      return res.data;
    },
    enabled: !!automationId && !!workspaceId,
  });

  return useMemo(
    () => ({
      automation: data ?? null,
      automationLoading: isLoading,
      automationError: error,
    }),
    [data, error, isLoading],
  );
}

export function useCreateAutomation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      workspaceId: string;
      name: string;
      description?: string;
      triggerType: string;
      triggerConfig: Record<string, unknown>;
      actionType: string;
      actionConfig: Record<string, unknown>;
      enabled?: boolean;
    }) => {
      const res = await apiClient<{ data: Automation }>(
        `/api/workspaces/${data.workspaceId}/automations`,
        {
          method: "POST",
          body: JSON.stringify(data),
        },
      );
      return res.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.automations.list(variables.workspaceId),
      });
    },
  });
}

export function useUpdateAutomation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      automationId: string;
      workspaceId: string;
      updates: Partial<{
        name: string;
        description: string;
        triggerType: string;
        triggerConfig: Record<string, unknown>;
        actionType: string;
        actionConfig: Record<string, unknown>;
        enabled: boolean;
      }>;
    }) => {
      const res = await apiClient<{ data: Automation }>(
        `/api/workspaces/${data.workspaceId}/automations/${data.automationId}`,
        {
          method: "PATCH",
          body: JSON.stringify(data.updates),
        },
      );
      return res.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.automations.list(variables.workspaceId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.automations.detail(variables.automationId),
      });
    },
  });
}

export function useDeleteAutomation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: { automationId: string; workspaceId: string }) => {
      await apiClient<{ data: null }>(
        `/api/workspaces/${data.workspaceId}/automations/${data.automationId}`,
        {
          method: "DELETE",
        },
      );
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.automations.list(variables.workspaceId),
      });
    },
  });
}

export function useToggleAutomation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: { automationId: string; workspaceId: string }) => {
      const res = await apiClient<{ data: Automation }>(
        `/api/workspaces/${data.workspaceId}/automations/${data.automationId}/toggle`,
        { method: "POST" },
      );
      return res.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.automations.list(variables.workspaceId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.automations.detail(variables.automationId),
      });
    },
  });
}
