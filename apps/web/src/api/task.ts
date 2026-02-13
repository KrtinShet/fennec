"use client";

import { useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { Task } from "@/types/task";
import { normalizeTask } from "@/types/task";
import { apiClient, USE_REAL_API } from "@/lib/client";
import {
  getTasksByProject,
  getTaskById as storeGetTaskById,
  createTask as storeCreateTask,
  updateTask as storeUpdateTask,
  deleteTask as storeDeleteTask,
  assignTask as storeAssignTask,
  retryTask as storeRetryTask,
  storeEmitter,
} from "@/api/mock/store";

// ----------------------------------------------------------------------

export function useGetTasks(projectId: string, _workspaceId: string) {
  const queryClient = useQueryClient();

  const { data, isLoading, error, isRefetching, refetch } = useQuery({
    queryKey: ["tasks", projectId],
    queryFn: async () => {
      if (USE_REAL_API) {
        const res = await apiClient<{ data: unknown[] }>(
          `/api/projects/${projectId}/tasks`,
        );
        return res.data.map(normalizeTask);
      }
      return getTasksByProject(projectId);
    },
    enabled: !!projectId,
  });

  // Subscribe to store changes
  useEffect(() => {
    return storeEmitter.on("tasks", () => {
      queryClient.invalidateQueries({ queryKey: ["tasks", projectId] });
    });
  }, [projectId, queryClient]);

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
      if (USE_REAL_API) {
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
      }

      const id = storeCreateTask({ ...data, projectId, workspaceId });
      const created = storeGetTaskById(id)!;

      // Simulate task lifecycle
      setTimeout(
        () => {
          storeUpdateTask(id, { status: "running" });
          setTimeout(
            () => {
              const roll = Math.random();
              if (roll < 0.8) {
                storeUpdateTask(id, {
                  status: "done",
                  completed_at: new Date().toISOString(),
                  cost_usd:
                    Math.round((0.05 + Math.random() * 0.4) * 100) / 100,
                });
              } else {
                storeUpdateTask(id, {
                  status: "failed",
                  error_message:
                    "Test suite failed: 2 assertions did not pass. Check the output log for details.",
                });
              }
            },
            5000 + Math.random() * 3000,
          );
        },
        2000 + Math.random() * 1000,
      );

      return created as Task;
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
      if (USE_REAL_API) {
        const res = await apiClient<{ data: unknown }>(`/api/tasks/${id}`, {
          method: "PUT",
          body: JSON.stringify(updates),
        });
        return normalizeTask(res.data);
      }
      storeUpdateTask(id, updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}

// ----------------------------------------------------------------------

export function useGetTask(taskId: string) {
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ["task", taskId],
    queryFn: async () => {
      if (USE_REAL_API) {
        const res = await apiClient<{ data: unknown }>(`/api/tasks/${taskId}`);
        return normalizeTask(res.data);
      }
      return storeGetTaskById(taskId);
    },
    enabled: !!taskId,
  });

  useEffect(() => {
    return storeEmitter.on("tasks", () => {
      queryClient.invalidateQueries({ queryKey: ["task", taskId] });
    });
  }, [taskId, queryClient]);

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
      if (USE_REAL_API) {
        await apiClient<{ data: null }>(`/api/tasks/${id}`, {
          method: "DELETE",
        });
        return;
      }
      storeDeleteTask(id);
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
      if (USE_REAL_API) {
        const res = await apiClient<{ data: Task }>(`/api/tasks/${id}/assign`, {
          method: "POST",
          body: JSON.stringify({ userId }),
        });
        return res.data;
      }
      storeAssignTask(id, userId);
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
      if (USE_REAL_API) {
        const res = await apiClient<{ data: Task }>(`/api/tasks/${id}/retry`, {
          method: "POST",
        });
        return res.data;
      }
      storeRetryTask(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}
