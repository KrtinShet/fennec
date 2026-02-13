"use client";

import { useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient, USE_REAL_API } from "@/lib/client";
import type { ExtendedProject } from "@/api/mock/data";
import {
  getProjectsByWorkspace,
  getProjectById as storeGetProjectById,
  createProject as storeCreateProject,
  updateProject as storeUpdateProject,
  deleteProject as storeDeleteProject,
  storeEmitter,
} from "@/api/mock/store";

// ----------------------------------------------------------------------

export function useGetProjects(workspaceId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: ["projects", workspaceId],
    queryFn: async () => {
      if (USE_REAL_API) {
        const res = await apiClient<{ data: ExtendedProject[] }>(
          `/api/workspaces/${workspaceId}/projects`,
        );
        return res.data;
      }
      return getProjectsByWorkspace(workspaceId);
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
  const queryClient = useQueryClient();

  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: ["project", projectId],
    queryFn: async () => {
      if (USE_REAL_API) {
        const res = await apiClient<{ data: ExtendedProject }>(
          `/api/projects/${projectId}`,
        );
        return res.data;
      }
      return storeGetProjectById(projectId) ?? null;
    },
    enabled: !!projectId,
  });

  useEffect(() => {
    return storeEmitter.on("projects", () => {
      queryClient.invalidateQueries({ queryKey: ["project", projectId] });
    });
  }, [projectId, queryClient]);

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
    mutationFn: async (data: {
      name: string;
      repoUrl: string;
      language: string;
    }) => {
      if (USE_REAL_API) {
        const res = await apiClient<{ data: ExtendedProject }>(
          `/api/workspaces/${workspaceId}/projects`,
          {
            method: "POST",
            body: JSON.stringify(data),
          },
        );
        return res.data;
      }
      return storeCreateProject({ ...data, workspaceId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projects", workspaceId] });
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
      if (USE_REAL_API) {
        const res = await apiClient<{ data: ExtendedProject }>(
          `/api/projects/${data.id}`,
          {
            method: "PUT",
            body: JSON.stringify(data.updates),
          },
        );
        return res.data;
      }
      storeUpdateProject(data.id, data.updates);
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["project", variables.id],
      });
      queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });
}

// ----------------------------------------------------------------------

export function useDeleteProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      if (USE_REAL_API) {
        await apiClient<{ data: null }>(`/api/projects/${id}`, {
          method: "DELETE",
        });
        return;
      }
      storeDeleteProject(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });
}
