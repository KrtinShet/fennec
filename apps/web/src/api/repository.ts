"use client";

import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/client";
import type { ExtendedRepository } from "@/types/repository";
import { queryKeys } from "@/api/query-keys";

export function useGetRepositories(workspaceId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: queryKeys.repositories.list(workspaceId),
    queryFn: async () => {
      const res = await apiClient<{ data: ExtendedRepository[] }>(
        `/api/workspaces/${workspaceId}/repositories`,
      );
      return res.data;
    },
    enabled: !!workspaceId,
  });

  return useMemo(
    () => ({
      repositories: (data as ExtendedRepository[]) ?? [],
      repositoriesLoading: isLoading,
      repositoriesError: error,
      repositoriesValidating: isRefetching,
      repositoriesEmpty: !isLoading && !data?.length,
    }),
    [data, error, isLoading, isRefetching],
  );
}

export function useGetRepositoriesByProject(projectId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: queryKeys.repositories.byProject(projectId),
    queryFn: async () => {
      const res = await apiClient<{ data: ExtendedRepository[] }>(
        `/api/projects/${projectId}/repositories`,
      );
      return res.data;
    },
    enabled: !!projectId,
  });

  return useMemo(
    () => ({
      repositories: (data as ExtendedRepository[]) ?? [],
      repositoriesLoading: isLoading,
      repositoriesError: error,
      repositoriesValidating: isRefetching,
      repositoriesEmpty: !isLoading && !data?.length,
    }),
    [data, error, isLoading, isRefetching],
  );
}

export function useCreateRepository() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      projectId: string;
      url: string;
      name: string;
      defaultBranch?: string;
      label?: string;
      languages?: string[];
    }) => {
      const res = await apiClient<{ data: ExtendedRepository }>(
        `/api/projects/${data.projectId}/repositories`,
        {
          method: "POST",
          body: JSON.stringify(data),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.repositories.all() });
    },
  });
}

export function useUpdateRepository() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      id: string;
      updates: Partial<
        Pick<
          ExtendedRepository,
          "url" | "name" | "default_branch" | "label" | "languages" | "status"
        >
      >;
    }) => {
      const res = await apiClient<{ data: ExtendedRepository }>(
        `/api/repositories/${data.id}`,
        {
          method: "PUT",
          body: JSON.stringify(data.updates),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.repositories.all() });
    },
  });
}

export function useDeleteRepository() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient<{ data: null }>(`/api/repositories/${id}`, {
        method: "DELETE",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.repositories.all() });
    },
  });
}
