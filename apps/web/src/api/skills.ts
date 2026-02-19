"use client";

import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/client";
import { queryKeys } from "@/api/query-keys";

// ----------------------------------------------------------------------

interface Skill {
  id: string;
  workspaceId: string;
  projectId: string | null;
  name: string;
  slug: string;
  type: "instruction" | "rule" | "template";
  content: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

// ----------------------------------------------------------------------

export function useGetSkills(workspaceId: string, projectId?: string | null) {
  const queryParams = projectId ? `?projectId=${projectId}` : "";
  const { data, isLoading, error, isRefetching, refetch } = useQuery({
    queryKey: queryKeys.skills.list(workspaceId, projectId ?? undefined),
    queryFn: async () => {
      const res = await apiClient<{ data: Skill[] }>(
        `/api/workspaces/${workspaceId}/skills${queryParams}`,
      );
      return res.data;
    },
    enabled: !!workspaceId,
  });

  const memoizedValue = useMemo(
    () => ({
      skills: (data as Skill[]) ?? [],
      skillsLoading: isLoading,
      skillsError: error,
      skillsValidating: isRefetching,
      skillsEmpty: !isLoading && !data?.length,
      skillsRefetch: refetch,
    }),
    [data, error, isLoading, isRefetching, refetch],
  );

  return memoizedValue;
}

// ----------------------------------------------------------------------

export function useCreateSkill(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      name: string;
      slug: string;
      type?: "instruction" | "rule" | "template";
      content: string;
      projectId?: string | null;
      sortOrder?: number;
    }) => {
      const res = await apiClient<{ data: Skill }>(
        `/api/workspaces/${workspaceId}/skills`,
        {
          method: "POST",
          body: JSON.stringify(data),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.skills.byWorkspace(workspaceId),
      });
    },
  });
}

// ----------------------------------------------------------------------

export function useUpdateSkill(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      skillId,
      updates,
    }: {
      skillId: string;
      updates: Partial<
        Pick<
          Skill,
          "name" | "slug" | "type" | "content" | "isActive" | "sortOrder"
        >
      >;
    }) => {
      const res = await apiClient<{ data: Skill }>(
        `/api/workspaces/${workspaceId}/skills/${skillId}`,
        {
          method: "PUT",
          body: JSON.stringify(updates),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.skills.byWorkspace(workspaceId),
      });
    },
  });
}

// ----------------------------------------------------------------------

export function useDeleteSkill(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (skillId: string) => {
      await apiClient<{ data: { success: boolean } }>(
        `/api/workspaces/${workspaceId}/skills/${skillId}`,
        { method: "DELETE" },
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.skills.byWorkspace(workspaceId),
      });
    },
  });
}

// ----------------------------------------------------------------------

export function useReorderSkills(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      skillIds,
      projectId,
    }: {
      skillIds: string[];
      projectId?: string | null;
    }) => {
      await apiClient<{ data: { success: boolean } }>(
        `/api/workspaces/${workspaceId}/skills/reorder`,
        {
          method: "PUT",
          body: JSON.stringify({ skillIds, projectId }),
        },
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.skills.byWorkspace(workspaceId),
      });
    },
  });
}
