"use client";

import { useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { Task } from "@/types/task";
import {
  getTasksByProject,
  createTask as storeCreateTask,
  updateTask as storeUpdateTask,
  storeEmitter,
} from "@/api/mock/store";

// ----------------------------------------------------------------------

export function useGetTasks(projectId: string, _workspaceId: string) {
  const queryClient = useQueryClient();

  const { data, isLoading, error, isRefetching, refetch } = useQuery({
    queryKey: ["tasks", projectId],
    queryFn: () => getTasksByProject(projectId),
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
      const id = storeCreateTask({ ...data, projectId, workspaceId });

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

      return id;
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
      storeUpdateTask(id, updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}
