"use client";

import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/client";
import { queryKeys } from "@/api/query-keys";

// ----------------------------------------------------------------------

interface Persona {
  id: string;
  workspaceId: string;
  name: string;
  avatar: string;
  role: string;
  instructions: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

// ----------------------------------------------------------------------

export function useGetPersonas(workspaceId: string) {
  const { data, isLoading, error, isRefetching, refetch } = useQuery({
    queryKey: queryKeys.personas.list(workspaceId),
    queryFn: async () => {
      const res = await apiClient<{ data: Persona[] }>(
        `/api/workspaces/${workspaceId}/personas`,
      );
      return res.data;
    },
    enabled: !!workspaceId,
  });

  const memoizedValue = useMemo(
    () => ({
      personas: (data as Persona[]) ?? [],
      personasLoading: isLoading,
      personasError: error,
      personasValidating: isRefetching,
      personasEmpty: !isLoading && !data?.length,
      personasRefetch: refetch,
    }),
    [data, error, isLoading, isRefetching, refetch],
  );

  return memoizedValue;
}

// ----------------------------------------------------------------------

export function useCreatePersona(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      name: string;
      avatar?: string;
      role: string;
      instructions: string;
      isDefault?: boolean;
    }) => {
      const res = await apiClient<{ data: Persona }>(
        `/api/workspaces/${workspaceId}/personas`,
        {
          method: "POST",
          body: JSON.stringify(data),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.personas.list(workspaceId),
      });
    },
  });
}

// ----------------------------------------------------------------------

export function useUpdatePersona(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      personaId,
      updates,
    }: {
      personaId: string;
      updates: Partial<
        Pick<Persona, "name" | "avatar" | "role" | "instructions" | "isDefault">
      >;
    }) => {
      const res = await apiClient<{ data: Persona }>(
        `/api/workspaces/${workspaceId}/personas/${personaId}`,
        {
          method: "PUT",
          body: JSON.stringify(updates),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.personas.list(workspaceId),
      });
    },
  });
}

// ----------------------------------------------------------------------

export function useDeletePersona(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (personaId: string) => {
      await apiClient<{ data: { success: boolean } }>(
        `/api/workspaces/${workspaceId}/personas/${personaId}`,
        { method: "DELETE" },
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.personas.list(workspaceId),
      });
    },
  });
}
