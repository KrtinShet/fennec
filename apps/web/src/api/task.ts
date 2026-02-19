"use client";

import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { Task } from "@/types/task";
import { normalizeTask } from "@/types/task";
import { apiClient } from "@/lib/client";
import { queryKeys } from "@/api/query-keys";

// ----------------------------------------------------------------------

export function useGetTasks(projectId: string, _workspaceId: string) {
  const { data, isLoading, error, isRefetching, refetch } = useQuery({
    queryKey: queryKeys.tasks.list(projectId),
    queryFn: async () => {
      const res = await apiClient<{ data: unknown[] }>(
        `/api/projects/${projectId}/tasks`,
      );
      return res.data.map(normalizeTask);
    },
    enabled: !!projectId,
  });

  const memoizedValue = useMemo(
    () => ({
      tasks: (data as (Task & { workspace_id: string })[]) ?? [],
      tasksLoading: isLoading,
      tasksError: error,
      tasksValidating: isRefetching,
      tasksEmpty: !isLoading && !data?.length,
      tasksRefetch: refetch,
    }),
    [data, error, isLoading, isRefetching, refetch],
  );

  return memoizedValue;
}

// ----------------------------------------------------------------------

export function useCreateTask(projectId: string, workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      title: string;
      description: string;
      priority: Task["priority"];
      acceptanceCriteria?: string;
      dependencies?: string[];
      sprintId?: string;
      model?: string;
      agentHarness?: string;
    }) => {
      const res = await apiClient<{ data: unknown }>(
        `/api/projects/${projectId}/tasks`,
        {
          method: "POST",
          body: JSON.stringify({
            workspaceId,
            title: data.title,
            description: data.description,
            priority: data.priority,
            acceptanceCriteria: data.acceptanceCriteria,
            dependencies: data.dependencies,
            sprintId: data.sprintId,
            model: data.model,
            agentHarness: data.agentHarness,
          }),
        },
      );
      return normalizeTask(res.data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.tasks.list(projectId),
      });
    },
  });
}

// ----------------------------------------------------------------------

export function useUpdateTask(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      updates,
    }: {
      id: string;
      updates: Partial<
        Pick<Task, "status" | "title" | "description" | "priority" | "tags">
      > & { dependencies?: string[] };
    }) => {
      const res = await apiClient<{ data: unknown }>(
        `/api/projects/${projectId}/tasks/${id}`,
        {
          method: "PUT",
          body: JSON.stringify(updates),
        },
      );
      return normalizeTask(res.data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all() });
    },
  });
}

// ----------------------------------------------------------------------

export function useGetTask(taskId: string, projectId: string) {
  const { data, isLoading, error } = useQuery({
    queryKey: queryKeys.tasks.detail(taskId),
    queryFn: async () => {
      const res = await apiClient<{ data: unknown }>(
        `/api/projects/${projectId}/tasks/${taskId}`,
      );
      return normalizeTask(res.data);
    },
    enabled: !!taskId && !!projectId,
  });

  const memoizedValue = useMemo(
    () => ({
      task: (data as (Task & { workspace_id: string }) | undefined) ?? null,
      taskLoading: isLoading,
      taskError: error,
      taskEmpty: !isLoading && !data,
    }),
    [data, error, isLoading],
  );

  return memoizedValue;
}

// ----------------------------------------------------------------------

export function useDeleteTask(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient<{ data: null }>(
        `/api/projects/${projectId}/tasks/${id}`,
        {
          method: "DELETE",
        },
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all() });
    },
  });
}

// ----------------------------------------------------------------------

export function useAssignTask(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, userId }: { id: string; userId: string }) => {
      const res = await apiClient<{ data: Task }>(
        `/api/projects/${projectId}/tasks/${id}/assign`,
        {
          method: "POST",
          body: JSON.stringify({ userId }),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all() });
    },
  });
}

// ----------------------------------------------------------------------

export function useRetryTask(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient<{ data: Task }>(
        `/api/projects/${projectId}/tasks/${id}/retry`,
        {
          method: "POST",
        },
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all() });
    },
  });
}
