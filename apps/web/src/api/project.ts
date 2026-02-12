"use client";

import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { ExtendedProject } from "@/api/mock/data";
import {
  getProjectsByWorkspace,
  createProject as storeCreateProject,
} from "@/api/mock/store";

// ----------------------------------------------------------------------

export function useGetProjects(workspaceId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: ["projects", workspaceId],
    queryFn: () => getProjectsByWorkspace(workspaceId),
    enabled: !!workspaceId,
  });

  const memoizedValue = useMemo(
    () => ({
      projects: (data as ExtendedProject[]) ?? [],
      projectsLoading: isLoading,
      projectsError: error,
      projectsValidating: isRefetching,
      projectsEmpty: !isLoading && !data?.length,
    }),
    [data, error, isLoading, isRefetching],
  );

  return memoizedValue;
}

// ----------------------------------------------------------------------

export function useCreateProject(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      name: string;
      repoUrl: string;
      language: string;
    }) => {
      return storeCreateProject({ ...data, workspaceId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projects", workspaceId] });
    },
  });
}
