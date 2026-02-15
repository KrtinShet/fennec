"use client";

import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { Task } from "@/types/task";
import { normalizeTask } from "@/types/task";
import { apiClient } from "@/lib/client";

// ----------------------------------------------------------------------

export function useGetTasks(projectId: string, _workspaceId: string) {
  const { data, isLoading, error, isRefetching, refetch } = useQuery({
    queryKey: ["tasks", projectId],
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
          }),
        },
      );
      return normalizeTask(res.data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks", projectId] });
    },
  });
}

// ----------------------------------------------------------------------

export function useUpdateTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      updates,
    }: {
      id: string;
      updates: Partial<
        Pick<Task, "status" | "title" | "description" | "priority" | "tags">
      >;
    }) => {
      const res = await apiClient<{ data: unknown }>(`/api/tasks/${id}`, {
        method: "PUT",
        body: JSON.stringify(updates),
      });
      return normalizeTask(res.data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}

// ----------------------------------------------------------------------

export function useGetTask(taskId: string) {
  const { data, isLoading, error } = useQuery({
    queryKey: ["task", taskId],
    queryFn: async () => {
      const res = await apiClient<{ data: unknown }>(`/api/tasks/${taskId}`);
      return normalizeTask(res.data);
    },
    enabled: !!taskId,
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

export function useDeleteTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient<{ data: null }>(`/api/tasks/${id}`, {
        method: "DELETE",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}

// ----------------------------------------------------------------------

export function useAssignTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, userId }: { id: string; userId: string }) => {
      const res = await apiClient<{ data: Task }>(`/api/tasks/${id}/assign`, {
        method: "POST",
        body: JSON.stringify({ userId }),
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}

// ----------------------------------------------------------------------

export function useRetryTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient<{ data: Task }>(`/api/tasks/${id}/retry`, {
        method: "POST",
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}
