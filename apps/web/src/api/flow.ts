"use client";

import { useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { Flow, FlowTemplate, FlowRun } from "@/types/flow";
import { apiClient, USE_REAL_API } from "@/lib/client";
import {
  getFlowsByProject,
  getFlowById as storeGetFlowById,
  createFlow as storeCreateFlow,
  updateFlow as storeUpdateFlow,
  deleteFlow as storeDeleteFlow,
  triggerFlowRun as storeTriggerFlowRun,
  getFlowRunsByFlowId,
  getFlowApprovals as storeGetFlowApprovals,
  approveFlowRun as storeApproveFlowRun,
  rejectFlowRun as storeRejectFlowRun,
  getFlowTemplatesFromStore,
  storeEmitter,
} from "@/api/mock/store";

// ----------------------------------------------------------------------

export function useGetFlows(projectId: string) {
  const queryClient = useQueryClient();

  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: ["flows", projectId],
    queryFn: async () => {
      if (USE_REAL_API) {
        const [flowsRes, templatesRes] = await Promise.all([
          apiClient<{ data: Flow[] }>(`/api/projects/${projectId}/flows`),
          apiClient<{ data: FlowTemplate[] }>(`/api/flow-templates`),
        ]);
        return { flows: flowsRes.data, templates: templatesRes.data };
      }
      return {
        flows: getFlowsByProject(projectId),
        templates: getFlowTemplatesFromStore(),
      };
    },
    enabled: !!projectId,
  });

  useEffect(() => {
    return storeEmitter.on("flows", () => {
      queryClient.invalidateQueries({ queryKey: ["flows", projectId] });
    });
  }, [projectId, queryClient]);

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

export function useGetFlow(flowId: string) {
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ["flow", flowId],
    queryFn: async () => {
      if (USE_REAL_API) {
        const res = await apiClient<{ data: Flow }>(`/api/flows/${flowId}`);
        return res.data;
      }
      return storeGetFlowById(flowId);
    },
    enabled: !!flowId,
  });

  useEffect(() => {
    return storeEmitter.on("flows", () => {
      queryClient.invalidateQueries({ queryKey: ["flow", flowId] });
    });
  }, [flowId, queryClient]);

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
  const queryClient = useQueryClient();

  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: ["flow-runs", flowId],
    queryFn: async () => {
      if (USE_REAL_API) {
        const res = await apiClient<{ data: FlowRun[] }>(
          `/api/flows/${flowId}/runs`,
        );
        return res.data;
      }
      return getFlowRunsByFlowId(flowId);
    },
    enabled: !!flowId,
  });

  useEffect(() => {
    return storeEmitter.on("flows", () => {
      queryClient.invalidateQueries({ queryKey: ["flow-runs", flowId] });
    });
  }, [flowId, queryClient]);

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

export function useGetFlowApprovals(projectId: string) {
  const queryClient = useQueryClient();

  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: ["flow-approvals", projectId],
    queryFn: async () => {
      if (USE_REAL_API) {
        const res = await apiClient<{ data: FlowRun[] }>(
          `/api/projects/${projectId}/flow-approvals`,
        );
        return res.data;
      }
      return storeGetFlowApprovals(projectId);
    },
    enabled: !!projectId,
  });

  useEffect(() => {
    return storeEmitter.on("flows", () => {
      queryClient.invalidateQueries({
        queryKey: ["flow-approvals", projectId],
      });
    });
  }, [projectId, queryClient]);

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

export function useCreateFlow(projectId: string, workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      name: string;
      description: string;
      templateId?: string;
      config?: Record<string, unknown>;
    }) => {
      if (USE_REAL_API) {
        const res = await apiClient<{ data: Flow }>(
          `/api/projects/${projectId}/flows`,
          {
            method: "POST",
            body: JSON.stringify(data),
          },
        );
        return res.data;
      }
      return storeCreateFlow({ ...data, projectId, workspaceId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["flows", projectId] });
    },
  });
}

// ----------------------------------------------------------------------

export function useUpdateFlow() {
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
      if (USE_REAL_API) {
        const res = await apiClient<{ data: Flow }>(`/api/flows/${id}`, {
          method: "PUT",
          body: JSON.stringify(updates),
        });
        return res.data;
      }
      storeUpdateFlow(id, updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["flows"] });
    },
  });
}

// ----------------------------------------------------------------------

export function useDeleteFlow() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      if (USE_REAL_API) {
        await apiClient<{ data: Flow }>(`/api/flows/${id}`, {
          method: "DELETE",
        });
        return;
      }
      storeDeleteFlow(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["flows"] });
    },
  });
}

// ----------------------------------------------------------------------

export function useTriggerFlow() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      flowId,
      input,
    }: {
      flowId: string;
      input?: Record<string, unknown>;
    }) => {
      if (USE_REAL_API) {
        const res = await apiClient<{ data: FlowRun }>(
          `/api/flows/${flowId}/trigger`,
          {
            method: "POST",
            body: JSON.stringify({ input }),
          },
        );
        return res.data;
      }
      return storeTriggerFlowRun(flowId, input);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["flows"] });
      queryClient.invalidateQueries({ queryKey: ["flow-runs"] });
    },
  });
}

// ----------------------------------------------------------------------

export function useApproveFlow() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (runId: string) => {
      if (USE_REAL_API) {
        const res = await apiClient(`/api/flow-approvals/${runId}/approve`, {
          method: "POST",
          body: JSON.stringify({}),
        });
        return res;
      }
      storeApproveFlowRun(runId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["flows"] });
      queryClient.invalidateQueries({ queryKey: ["flow-approvals"] });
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
      if (USE_REAL_API) {
        const res = await apiClient(`/api/flow-approvals/${runId}/reject`, {
          method: "POST",
          body: JSON.stringify({ comment }),
        });
        return res;
      }
      storeRejectFlowRun(runId, comment);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["flows"] });
      queryClient.invalidateQueries({ queryKey: ["flow-approvals"] });
    },
  });
}
