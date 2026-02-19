"use client";

import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/client";
import type { ExtendedProject } from "@/types/project";
import { queryKeys } from "@/api/query-keys";

// ----------------------------------------------------------------------

export function useGetProjects(workspaceId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: queryKeys.projects.list(workspaceId),
    queryFn: async () => {
      const res = await apiClient<{ data: ExtendedProject[] }>(
        `/api/workspaces/${workspaceId}/projects`,
      );
      return res.data;
    },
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

export function useGetProject(projectId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: queryKeys.projects.detail(projectId),
    queryFn: async () => {
      const res = await apiClient<{ data: ExtendedProject }>(
        `/api/projects/${projectId}`,
      );
      return res.data;
    },
    enabled: !!projectId,
  });

  const memoizedValue = useMemo(
    () => ({
      project: (data as ExtendedProject | undefined) ?? null,
      projectLoading: isLoading,
      projectError: error,
      projectValidating: isRefetching,
      projectEmpty: !isLoading && !data,
    }),
    [data, error, isLoading, isRefetching],
  );

  return memoizedValue;
}

// ----------------------------------------------------------------------

export function useCreateProject(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: { name: string }) => {
      const res = await apiClient<{ data: ExtendedProject }>(
        `/api/workspaces/${workspaceId}/projects`,
        {
          method: "POST",
          body: JSON.stringify(data),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.projects.list(workspaceId),
      });
    },
  });
}

// ----------------------------------------------------------------------

export function useUpdateProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      id: string;
      updates: Partial<
        Pick<
          ExtendedProject,
          "name" | "description" | "languages" | "status" | "active" | "model"
        >
      >;
    }) => {
      const res = await apiClient<{ data: ExtendedProject }>(
        `/api/projects/${data.id}`,
        {
          method: "PUT",
          body: JSON.stringify(data.updates),
        },
      );
      return res.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.projects.detail(variables.id),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.projects.all() });
    },
  });
}

// ----------------------------------------------------------------------

export function useDeleteProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient<{ data: null }>(`/api/projects/${id}`, {
        method: "DELETE",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.projects.all() });
    },
  });
}
