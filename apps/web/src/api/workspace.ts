"use client";

import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { ExtendedWorkspace } from "@/types/workspace";
import { apiClient } from "@/lib/client";
import { queryKeys } from "@/api/query-keys";

// ----------------------------------------------------------------------

export function useGetWorkspaces() {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: queryKeys.workspaces.all(),
    queryFn: async () => {
      const res = await apiClient<{ data: ExtendedWorkspace[] }>(
        "/api/workspaces",
      );
      return res.data;
    },
  });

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
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: queryKeys.workspaces.detail(id),
    queryFn: async () => {
      const res = await apiClient<{ data: ExtendedWorkspace }>(
        `/api/workspaces/${id}`,
      );
      return res.data;
    },
    enabled: !!id,
  });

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
      const res = await apiClient<{ data: ExtendedWorkspace }>(
        "/api/workspaces",
        {
          method: "POST",
          body: JSON.stringify(data),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() });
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
      const res = await apiClient<{ data: ExtendedWorkspace }>(
        `/api/workspaces/${id}`,
        {
          method: "PUT",
          body: JSON.stringify(updates),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() });
    },
  });
}

// ----------------------------------------------------------------------

export function useDeleteWorkspace() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient<{ data: null }>(`/api/workspaces/${id}`, {
        method: "DELETE",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() });
    },
  });
}
