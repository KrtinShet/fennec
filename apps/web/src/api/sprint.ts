"use client";

import { useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { SprintWithTasks } from "@/types/sprint";
import { apiClient, USE_REAL_API } from "@/lib/client";
import {
  createSprint as storeCreateSprint,
  getSprintById as storeGetSprintById,
  getSprintsByProject,
  updateSprint as storeUpdateSprint,
  deleteSprint as storeDeleteSprint,
  startSprint as storeStartSprint,
  completeSprint as storeCompleteSprint,
  storeEmitter,
} from "@/api/mock/store";

// ----------------------------------------------------------------------

export function useGetSprints(projectId: string) {
  const queryClient = useQueryClient();

  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: ["sprints", projectId],
    queryFn: async () => {
      if (USE_REAL_API) {
        const res = await apiClient<{ data: SprintWithTasks[] }>(
          `/api/projects/${projectId}/sprints`,
        );
        return res.data;
      }
      return getSprintsByProject(projectId);
    },
    enabled: !!projectId,
  });

  useEffect(() => {
    return storeEmitter.on("sprints", () => {
      queryClient.invalidateQueries({ queryKey: ["sprints", projectId] });
    });
  }, [projectId, queryClient]);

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

export function useGetSprint(sprintId: string) {
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ["sprint", sprintId],
    queryFn: async () => {
      if (USE_REAL_API) {
        const res = await apiClient<{ data: SprintWithTasks }>(
          `/api/sprints/${sprintId}`,
        );
        return res.data;
      }
      return storeGetSprintById(sprintId) ?? null;
    },
    enabled: !!sprintId,
  });

  useEffect(() => {
    return storeEmitter.on("sprints", () => {
      queryClient.invalidateQueries({ queryKey: ["sprint", sprintId] });
    });
  }, [sprintId, queryClient]);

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

export function useCreateSprint(workspaceId: string, projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      name: string;
      goal: string;
      taskIds: string[];
      startDate: string;
      endDate: string;
    }) => {
      if (USE_REAL_API) {
        const res = await apiClient<{ data: SprintWithTasks }>(
          `/api/projects/${projectId}/sprints`,
          {
            method: "POST",
            body: JSON.stringify({
              workspaceId,
              name: data.name,
              goal: data.goal,
              startDate: data.startDate,
              endDate: data.endDate,
            }),
          },
        );
        return res.data;
      }
      return storeCreateSprint({ ...data, workspaceId, projectId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sprints", projectId] });
    },
  });
}

// ----------------------------------------------------------------------

export function useUpdateSprint() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      id: string;
      updates: Partial<
        Pick<
          SprintWithTasks,
          "name" | "goal" | "status" | "start_date" | "end_date"
        >
      >;
    }) => {
      if (USE_REAL_API) {
        const res = await apiClient<{ data: SprintWithTasks }>(
          `/api/sprints/${data.id}`,
          {
            method: "PUT",
            body: JSON.stringify(data.updates),
          },
        );
        return res.data;
      }
      storeUpdateSprint(data.id, data.updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sprints"] });
    },
  });
}

// ----------------------------------------------------------------------

export function useDeleteSprint() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      if (USE_REAL_API) {
        await apiClient<{ data: null }>(`/api/sprints/${id}`, {
          method: "DELETE",
        });
        return;
      }
      storeDeleteSprint(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sprints"] });
    },
  });
}

// ----------------------------------------------------------------------

export function useStartSprint() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      if (USE_REAL_API) {
        const res = await apiClient<{ data: SprintWithTasks }>(
          `/api/sprints/${id}/start`,
          { method: "POST" },
        );
        return res.data;
      }
      storeStartSprint(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sprints"] });
    },
  });
}

// ----------------------------------------------------------------------

export function useCompleteSprint() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      if (USE_REAL_API) {
        const res = await apiClient<{ data: SprintWithTasks }>(
          `/api/sprints/${id}/complete`,
          { method: "POST" },
        );
        return res.data;
      }
      storeCompleteSprint(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sprints"] });
    },
  });
}
