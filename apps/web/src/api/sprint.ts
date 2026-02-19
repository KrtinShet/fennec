"use client";

import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { SprintWithTasks } from "@/types/sprint";
import { normalizeSprint } from "@/types/sprint";
import { apiClient } from "@/lib/client";
import { queryKeys } from "@/api/query-keys";

// ----------------------------------------------------------------------

export function useGetSprints(projectId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: queryKeys.sprints.list(projectId),
    queryFn: async () => {
      const res = await apiClient<{ data: SprintWithTasks[] }>(
        `/api/projects/${projectId}/sprints`,
      );
      return res.data.map(normalizeSprint);
    },
    enabled: !!projectId,
  });

  const memoizedValue = useMemo(
    () => ({
      sprints: (data as SprintWithTasks[]) ?? [],
      sprintsLoading: isLoading,
      sprintsError: error,
      sprintsValidating: isRefetching,
      sprintsEmpty: !isLoading && !data?.length,
    }),
    [data, error, isLoading, isRefetching],
  );

  return memoizedValue;
}

// ----------------------------------------------------------------------

export function useGetSprint(sprintId: string, projectId: string) {
  const { data, isLoading, error } = useQuery({
    queryKey: queryKeys.sprints.detail(sprintId),
    queryFn: async () => {
      const res = await apiClient<{ data: SprintWithTasks }>(
        `/api/projects/${projectId}/sprints/${sprintId}`,
      );
      return normalizeSprint(res.data);
    },
    enabled: !!sprintId && !!projectId,
  });

  const memoizedValue = useMemo(
    () => ({
      sprint: (data as SprintWithTasks) ?? null,
      sprintLoading: isLoading,
      sprintError: error,
      sprintEmpty: !isLoading && !data,
    }),
    [data, error, isLoading],
  );

  return memoizedValue;
}

// ----------------------------------------------------------------------

export function useCreateSprint(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      name: string;
      goal: string;
      taskIds: string[];
      startDate: string;
      endDate: string;
    }) => {
      const res = await apiClient<{ data: SprintWithTasks }>(
        `/api/projects/${projectId}/sprints`,
        {
          method: "POST",
          body: JSON.stringify({
            name: data.name,
            goal: data.goal,
            taskIds: data.taskIds,
            startDate: data.startDate,
            endDate: data.endDate,
          }),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.sprints.list(projectId),
      });
    },
  });
}

// ----------------------------------------------------------------------

export function useUpdateSprint(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      id: string;
      updates: Partial<
        Pick<
          SprintWithTasks,
          "name" | "goal" | "status" | "startDate" | "endDate"
        >
      >;
    }) => {
      const res = await apiClient<{ data: SprintWithTasks }>(
        `/api/projects/${projectId}/sprints/${data.id}`,
        {
          method: "PUT",
          body: JSON.stringify(data.updates),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.sprints.list(projectId),
      });
    },
  });
}

// ----------------------------------------------------------------------

export function useDeleteSprint(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient<{ data: null }>(
        `/api/projects/${projectId}/sprints/${id}`,
        {
          method: "DELETE",
        },
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.sprints.list(projectId),
      });
    },
  });
}

// ----------------------------------------------------------------------

export function useStartSprint(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient<{ data: SprintWithTasks }>(
        `/api/projects/${projectId}/sprints/${id}/start`,
        { method: "POST" },
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.sprints.list(projectId),
      });
    },
  });
}

// ----------------------------------------------------------------------

export function useCompleteSprint(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient<{ data: SprintWithTasks }>(
        `/api/projects/${projectId}/sprints/${id}/complete`,
        { method: "POST" },
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.sprints.list(projectId),
      });
    },
  });
}
