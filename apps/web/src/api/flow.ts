"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Flow, FlowTemplate, FlowRun } from "@/types/flow";
import {
  getFlowsForProject,
  getFlowTemplates,
  getFlowRunsForFlow,
  getPendingApprovals,
} from "@/api/mock/data";

// ----------------------------------------------------------------------

export function useGetFlows(projectId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: ["flows", projectId],
    queryFn: () => ({
      flows: getFlowsForProject(projectId),
      templates: getFlowTemplates(),
    }),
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

export function useGetFlowRuns(flowId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: ["flow-runs", flowId],
    queryFn: () => getFlowRunsForFlow(flowId),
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

export function useGetFlowApprovals(projectId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: ["flow-approvals", projectId],
    queryFn: () => getPendingApprovals(projectId),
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
