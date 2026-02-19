"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/client";
import { queryKeys } from "@/api/query-keys";

// ─── Types ──────────────────────────────────────────────────────────────────

interface TaskProposal {
  id: string;
  title: string;
  description: string;
  dependencies: string[];
  acceptanceCriteria: string[];
  estimatedCost: number;
  suggestedModel: string;
  status: "proposed" | "approved" | "dismissed";
}

interface TaskReviewResult {
  taskId: string;
  passed: boolean;
  feedback: string;
  criteriaResults: Array<{
    criterion: string;
    met: boolean;
    notes: string;
  }>;
}

// ─── Hooks ──────────────────────────────────────────────────────────────────

export function useDecomposeMission() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      threadId,
      mission,
      projectContext,
      repoStructure,
      techStack,
      depth,
    }: {
      threadId: string;
      mission: string;
      projectContext?: string;
      repoStructure?: string;
      techStack?: string;
      depth?: "shallow" | "deep";
    }) => {
      const res = await apiClient<{ data: TaskProposal[] }>(
        `/api/threads/${threadId}/decompose`,
        {
          method: "POST",
          body: JSON.stringify({
            mission,
            projectContext,
            repoStructure,
            techStack,
            depth,
          }),
        },
      );
      return res.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.brain.threadMessages(variables.threadId),
      });
    },
  });
}

// ----------------------------------------------------------------------

export function useApproveProposals() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      threadId,
      workspaceId,
      projectId,
      proposals,
    }: {
      threadId: string;
      workspaceId: string;
      projectId: string;
      proposals: TaskProposal[];
    }) => {
      const res = await apiClient<{ data: unknown[] }>(
        `/api/threads/${threadId}/approve-proposals`,
        {
          method: "POST",
          body: JSON.stringify({ workspaceId, projectId, proposals }),
        },
      );
      return res.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.tasks.list(variables.projectId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.brain.threadMessages(variables.threadId),
      });
    },
  });
}

// ----------------------------------------------------------------------

export function useReviewTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      taskId,
      agentOutput,
    }: {
      taskId: string;
      agentOutput: string;
    }) => {
      const res = await apiClient<{ data: TaskReviewResult }>(
        `/api/tasks/${taskId}/review`,
        {
          method: "POST",
          body: JSON.stringify({ agentOutput }),
        },
      );
      return res.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.tasks.detail(variables.taskId),
      });
    },
  });
}
