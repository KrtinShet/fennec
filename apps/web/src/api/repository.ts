"use client";

import { useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient, USE_REAL_API } from "@/lib/client";
import type { ExtendedRepository } from "@/api/mock/data";
import {
  getRepositoriesByWorkspace,
  getRepositoriesByProject,
  createRepository as storeCreateRepository,
  updateRepository as storeUpdateRepository,
  deleteRepository as storeDeleteRepository,
  storeEmitter,
} from "@/api/mock/store";

export function useGetRepositories(workspaceId: string) {
  const queryClient = useQueryClient();

  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: ["repositories", workspaceId],
    queryFn: async () => {
      if (USE_REAL_API) {
        const res = await apiClient<{ data: ExtendedRepository[] }>(
          `/api/workspaces/${workspaceId}/repositories`,
        );
        return res.data;
      }
      return getRepositoriesByWorkspace(workspaceId);
    },
    enabled: !!workspaceId,
  });

  useEffect(() => {
    return storeEmitter.on("repositories", () => {
      queryClient.invalidateQueries({
        queryKey: ["repositories", workspaceId],
      });
    });
  }, [workspaceId, queryClient]);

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
  const queryClient = useQueryClient();

  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: ["repositories", "project", projectId],
    queryFn: async () => {
      if (USE_REAL_API) {
        const res = await apiClient<{ data: ExtendedRepository[] }>(
          `/api/projects/${projectId}/repositories`,
        );
        return res.data;
      }
      return getRepositoriesByProject(projectId);
    },
    enabled: !!projectId,
  });

  useEffect(() => {
    return storeEmitter.on("repositories", () => {
      queryClient.invalidateQueries({
        queryKey: ["repositories", "project", projectId],
      });
    });
  }, [projectId, queryClient]);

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
      if (USE_REAL_API) {
        const res = await apiClient<{ data: ExtendedRepository }>(
          `/api/projects/${data.projectId}/repositories`,
          {
            method: "POST",
            body: JSON.stringify(data),
          },
        );
        return res.data;
      }
      return storeCreateRepository(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["repositories"] });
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
      if (USE_REAL_API) {
        const res = await apiClient<{ data: ExtendedRepository }>(
          `/api/repositories/${data.id}`,
          {
            method: "PUT",
            body: JSON.stringify(data.updates),
          },
        );
        return res.data;
      }
      storeUpdateRepository(data.id, data.updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["repositories"] });
    },
  });
}

export function useDeleteRepository() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      if (USE_REAL_API) {
        await apiClient<{ data: null }>(`/api/repositories/${id}`, {
          method: "DELETE",
        });
        return;
      }
      storeDeleteRepository(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["repositories"] });
    },
  });
}
