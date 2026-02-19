"use client";

import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/client";
import { queryKeys } from "@/api/query-keys";

// ----------------------------------------------------------------------

interface WorkspaceTemplate {
  id: string;
  name: string;
  description: string;
  icon: string;
  projects: { name: string; description: string }[];
  skills: {
    name: string;
    slug: string;
    type: "instruction" | "rule" | "template";
    content: string;
  }[];
  personas: {
    name: string;
    role: string;
    avatar: string;
    instructions: string;
  }[];
  settings: Record<string, unknown>;
}

interface ApplyTemplateResult {
  projectsCreated: number;
  skillsCreated: number;
  personasCreated: number;
  settingsApplied: number;
}

// ----------------------------------------------------------------------

export function useGetTemplates() {
  const { data, isLoading, error } = useQuery({
    queryKey: queryKeys.templates.all(),
    queryFn: async () => {
      const res = await apiClient<{ data: WorkspaceTemplate[] }>(
        "/api/templates",
      );
      return res.data;
    },
  });

  const memoizedValue = useMemo(
    () => ({
      templates: (data as WorkspaceTemplate[]) ?? [],
      templatesLoading: isLoading,
      templatesError: error,
      templatesEmpty: !isLoading && !data?.length,
    }),
    [data, error, isLoading],
  );

  return memoizedValue;
}

// ----------------------------------------------------------------------

export function useApplyTemplate(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (templateId: string) => {
      const res = await apiClient<{ data: ApplyTemplateResult }>(
        `/api/workspaces/${workspaceId}/apply-template`,
        {
          method: "POST",
          body: JSON.stringify({ templateId }),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.projects.list(workspaceId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.skills.byWorkspace(workspaceId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.personas.list(workspaceId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.settings.list(workspaceId),
      });
    },
  });
}
