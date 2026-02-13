"use client";

import { useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { ExtendedWorkspace } from "@/api/mock/data";
import {
  getWorkspaces,
  getWorkspaceById as storeGetWorkspaceById,
  createWorkspace as storeCreateWorkspace,
  updateWorkspace as storeUpdateWorkspace,
  deleteWorkspace as storeDeleteWorkspace,
  storeEmitter,
} from "@/api/mock/store";
import { apiClient, USE_REAL_API } from "@/lib/client";

// ----------------------------------------------------------------------

export function useGetWorkspaces() {
  const queryClient = useQueryClient();

  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: ["workspaces"],
    queryFn: async () => {
      if (USE_REAL_API) {
        const res = await apiClient<{ data: ExtendedWorkspace[] }>(
          "/api/workspaces",
        );
        return res.data;
      }
      return getWorkspaces();
    },
  });

  useEffect(() => {
    return storeEmitter.on("workspaces", () => {
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
    });
  }, [queryClient]);

  const memoizedValue = useMemo(
    () => ({
      workspaces: (data as ExtendedWorkspace[]) ?? [],
      workspacesLoading: isLoading,
      workspacesError: error,
      workspacesValidating: isRefetching,
      workspacesEmpty: !isLoading && !data?.length,
    }),
    [data, error, isLoading, isRefetching],
  );

  return memoizedValue;
}

// ----------------------------------------------------------------------

export function useGetWorkspace(id: string) {
  const queryClient = useQueryClient();

  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: ["workspaces", id],
    queryFn: async () => {
      if (USE_REAL_API) {
        const res = await apiClient<{ data: ExtendedWorkspace }>(
          `/api/workspaces/${id}`,
        );
        return res.data;
      }
      return storeGetWorkspaceById(id);
    },
    enabled: !!id,
  });

  useEffect(() => {
    return storeEmitter.on("workspaces", () => {
      queryClient.invalidateQueries({ queryKey: ["workspaces", id] });
    });
  }, [id, queryClient]);

  const memoizedValue = useMemo(
    () => ({
      workspace: data as ExtendedWorkspace | undefined,
      workspaceLoading: isLoading,
      workspaceError: error,
      workspaceValidating: isRefetching,
      workspaceEmpty: !isLoading && !data,
    }),
    [data, error, isLoading, isRefetching],
  );

  return memoizedValue;
}

// ----------------------------------------------------------------------

export function useCreateWorkspace() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      name: string;
      description: string;
      accent?: string;
      type?: ExtendedWorkspace["type"];
    }) => {
      if (USE_REAL_API) {
        const res = await apiClient<{ data: ExtendedWorkspace }>(
          "/api/workspaces",
          {
            method: "POST",
            body: JSON.stringify(data),
          },
        );
        return res.data;
      }
      return storeCreateWorkspace(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
    },
  });
}

// ----------------------------------------------------------------------

export function useUpdateWorkspace() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      updates,
    }: {
      id: string;
      updates: Partial<
        Pick<ExtendedWorkspace, "name" | "description" | "accent" | "type">
      >;
    }) => {
      if (USE_REAL_API) {
        const res = await apiClient<{ data: ExtendedWorkspace }>(
          `/api/workspaces/${id}`,
          {
            method: "PUT",
            body: JSON.stringify(updates),
          },
        );
        return res.data;
      }
      storeUpdateWorkspace(id, updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
    },
  });
}

// ----------------------------------------------------------------------

export function useDeleteWorkspace() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      if (USE_REAL_API) {
        await apiClient<{ data: null }>(`/api/workspaces/${id}`, {
          method: "DELETE",
        });
        return;
      }
      storeDeleteWorkspace(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
    },
  });
}
