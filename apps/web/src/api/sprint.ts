"use client";

import { useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { SprintWithTasks } from "@/types/sprint";
import { getSprintsForProject } from "@/api/mock/data";
import {
  createSprint as storeCreateSprint,
  storeEmitter,
} from "@/api/mock/store";

// ----------------------------------------------------------------------

export function useGetSprints(projectId: string) {
  const queryClient = useQueryClient();

  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: ["sprints", projectId],
    queryFn: () => getSprintsForProject(projectId),
    enabled: !!projectId,
  });

  // Subscribe to store changes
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
      return storeCreateSprint({ ...data, workspaceId, projectId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sprints", projectId] });
    },
  });
}
