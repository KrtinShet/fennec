"use client";

import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { Flow, FlowTemplate, FlowRun } from "@/types/flow";
import { apiClient } from "@/lib/client";
import { queryKeys } from "@/api/query-keys";

// ----------------------------------------------------------------------

export function useGetFlows(projectId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: queryKeys.flows.list(projectId),
    queryFn: async () => {
      const [flowsRes, templatesRes] = await Promise.all([
        apiClient<{ data: Flow[] }>(`/api/projects/${projectId}/flows`),
        apiClient<{ data: FlowTemplate[] }>(`/api/flow-templates`),
      ]);
      return { flows: flowsRes.data, templates: templatesRes.data };
    },
    enabled: !!projectId,
  });

  const memoizedValue = useMemo(
    () => ({
      flows: (data?.flows as Flow[]) ?? [],
      templates: (data?.templates as FlowTemplate[]) ?? [],
      flowsLoading: isLoading,
      flowsError: error,
      flowsValidating: isRefetching,
      flowsEmpty: !isLoading && !data?.flows?.length,
    }),
    [data, error, isLoading, isRefetching],
  );

  return memoizedValue;
}

// ----------------------------------------------------------------------

export function useGetFlow(flowId: string, projectId: string) {
  const { data, isLoading, error } = useQuery({
    queryKey: queryKeys.flows.detail(flowId),
    queryFn: async () => {
      const res = await apiClient<{ data: Flow }>(
        `/api/projects/${projectId}/flows/${flowId}`,
      );
      return res.data;
    },
    enabled: !!flowId && !!projectId,
  });

  const memoizedValue = useMemo(
    () => ({
      flow: data as Flow | undefined,
      flowLoading: isLoading,
      flowError: error,
    }),
    [data, error, isLoading],
  );

  return memoizedValue;
}

// ----------------------------------------------------------------------

export function useGetFlowRuns(flowId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: queryKeys.flows.runs(flowId),
    queryFn: async () => {
      const res = await apiClient<{ data: FlowRun[] }>(
        `/api/flows/${flowId}/runs`,
      );
      return res.data;
    },
    enabled: !!flowId,
  });

  const memoizedValue = useMemo(
    () => ({
      runs: (data as FlowRun[]) ?? [],
      runsLoading: isLoading,
      runsError: error,
      runsValidating: isRefetching,
      runsEmpty: !isLoading && !data?.length,
    }),
    [data, error, isLoading, isRefetching],
  );

  return memoizedValue;
}

// ----------------------------------------------------------------------

export interface FlowRunStepRecord {
  id: string;
  flowRunId: string;
  nodeId: string;
  nodeName: string | null;
  nodeType: string | null;
  status: "pending" | "running" | "completed" | "failed" | "skipped";
  input: unknown;
  output: unknown;
  error: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
}

export function useGetFlowRunSteps(flowRunId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: queryKeys.flows.runSteps(flowRunId),
    queryFn: async () => {
      const res = await apiClient<{ data: FlowRunStepRecord[] }>(
        `/api/flow-runs/${flowRunId}/steps`,
      );
      return res.data;
    },
    enabled: !!flowRunId,
    staleTime: 30_000, // TODO E39: add push invalidation for flow-run-steps
  });

  const memoizedValue = useMemo(
    () => ({
      steps: (data as FlowRunStepRecord[]) ?? [],
      stepsLoading: isLoading,
      stepsError: error,
      stepsValidating: isRefetching,
      stepsEmpty: !isLoading && !data?.length,
    }),
    [data, error, isLoading, isRefetching],
  );

  return memoizedValue;
}

// ----------------------------------------------------------------------

export function useGetFlowApprovals(projectId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: queryKeys.flows.approvals(projectId),
    queryFn: async () => {
      const res = await apiClient<{ data: FlowRun[] }>(
        `/api/projects/${projectId}/flow-approvals`,
      );
      return res.data;
    },
    enabled: !!projectId,
  });

  const memoizedValue = useMemo(
    () => ({
      approvals: (data as FlowRun[]) ?? [],
      approvalsLoading: isLoading,
      approvalsError: error,
      approvalsValidating: isRefetching,
      approvalsEmpty: !isLoading && !data?.length,
    }),
    [data, error, isLoading, isRefetching],
  );

  return memoizedValue;
}

// ----------------------------------------------------------------------

export function useCreateFlow(projectId: string, _workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      name: string;
      description: string;
      templateId?: string;
      config?: Record<string, unknown>;
    }) => {
      const res = await apiClient<{ data: Flow }>(
        `/api/projects/${projectId}/flows`,
        {
          method: "POST",
          body: JSON.stringify(data),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.flows.list(projectId),
      });
    },
  });
}

// ----------------------------------------------------------------------

export function useUpdateFlow(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      updates,
    }: {
      id: string;
      updates: Partial<
        Pick<
          Flow,
          | "name"
          | "description"
          | "status"
          | "trigger"
          | "steps"
          | "approval_gate_enabled"
        >
      >;
    }) => {
      const res = await apiClient<{ data: Flow }>(
        `/api/projects/${projectId}/flows/${id}`,
        {
          method: "PUT",
          body: JSON.stringify(updates),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.flows.all() });
    },
  });
}

// ----------------------------------------------------------------------

export function useDeleteFlow(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient<{ data: Flow }>(
        `/api/projects/${projectId}/flows/${id}`,
        {
          method: "DELETE",
        },
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.flows.all() });
    },
  });
}

// ----------------------------------------------------------------------

export function useTriggerFlow(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      flowId,
      input,
    }: {
      flowId: string;
      input?: Record<string, unknown>;
    }) => {
      const res = await apiClient<{ data: FlowRun }>(
        `/api/projects/${projectId}/flows/${flowId}/trigger`,
        {
          method: "POST",
          body: JSON.stringify({ input }),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.flows.all() });
      queryClient.invalidateQueries({ queryKey: queryKeys.flows.allRuns() });
    },
  });
}

// ----------------------------------------------------------------------

export function useApproveFlow() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (runId: string) => {
      const res = await apiClient(`/api/flow-approvals/${runId}/approve`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      return res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.flows.all() });
      queryClient.invalidateQueries({
        queryKey: queryKeys.flows.allApprovals(),
      });
    },
  });
}

// ----------------------------------------------------------------------

export function useRejectFlow() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      runId,
      comment,
    }: {
      runId: string;
      comment?: string;
    }) => {
      const res = await apiClient(`/api/flow-approvals/${runId}/reject`, {
        method: "POST",
        body: JSON.stringify({ comment }),
      });
      return res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.flows.all() });
      queryClient.invalidateQueries({
        queryKey: queryKeys.flows.allApprovals(),
      });
    },
  });
}
