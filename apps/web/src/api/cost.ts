"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type {
  CostSummary,
  CostTimeSeriesPoint,
  TaskCost,
  CostGroupBy,
  WorkspaceCostSummary,
  CostByModelEntry,
  CostTimeSeriesEntry,
  ThreadCostSummary,
} from "@/types/cost";
import { apiClient } from "@/lib/client";
import { queryKeys } from "@/api/query-keys";

// ─── Cost by Project ────────────────────────────────────────────────────────

export function useGetCosts(projectId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: queryKeys.costs.list(projectId),
    queryFn: async () => {
      const res = await apiClient<{
        data: {
          summary: CostSummary;
          timeSeries: CostTimeSeriesPoint[];
          taskCosts: TaskCost[];
          budgetLimit: number;
        };
      }>(`/api/projects/${projectId}/costs`);
      return res.data;
    },
    enabled: !!projectId,
  });

  const memoizedValue = useMemo(
    () => ({
      summary: (data?.summary as CostSummary) ?? null,
      timeSeries: (data?.timeSeries as CostTimeSeriesPoint[]) ?? [],
      taskCosts: (data?.taskCosts as TaskCost[]) ?? [],
      budgetLimit: data?.budgetLimit ?? 0,
      costsLoading: isLoading,
      costsError: error,
      costsValidating: isRefetching,
    }),
    [data, error, isLoading, isRefetching],
  );

  return memoizedValue;
}

// ─── Cost by Workspace ──────────────────────────────────────────────────────

export function useGetWorkspaceCosts(
  workspaceId: string,
  timeRange?: { from?: string; to?: string },
) {
  const params = new URLSearchParams();
  if (timeRange?.from) params.set("from", timeRange.from);
  if (timeRange?.to) params.set("to", timeRange.to);
  const qs = params.toString();

  const { data, isLoading, error } = useQuery({
    queryKey: queryKeys.costs.workspace(workspaceId, timeRange),
    queryFn: async () => {
      const res = await apiClient<{ data: WorkspaceCostSummary }>(
        `/api/workspaces/${workspaceId}/costs${qs ? `?${qs}` : ""}`,
      );
      return res.data;
    },
    enabled: !!workspaceId,
  });

  return useMemo(
    () => ({
      workspaceCosts: data ?? null,
      workspaceCostsLoading: isLoading,
      workspaceCostsError: error,
    }),
    [data, isLoading, error],
  );
}

// ─── Cost by Model ──────────────────────────────────────────────────────────

export function useGetCostByModel(
  workspaceId: string,
  timeRange?: { from?: string; to?: string },
) {
  const params = new URLSearchParams();
  if (timeRange?.from) params.set("from", timeRange.from);
  if (timeRange?.to) params.set("to", timeRange.to);
  const qs = params.toString();

  const { data, isLoading, error } = useQuery({
    queryKey: queryKeys.costs.byModel(workspaceId, timeRange),
    queryFn: async () => {
      const res = await apiClient<{ data: CostByModelEntry[] }>(
        `/api/workspaces/${workspaceId}/costs/by-model${qs ? `?${qs}` : ""}`,
      );
      return res.data;
    },
    enabled: !!workspaceId,
  });

  return useMemo(
    () => ({
      costByModel: data ?? [],
      costByModelLoading: isLoading,
      costByModelError: error,
    }),
    [data, isLoading, error],
  );
}

// ─── Cost Time Series ───────────────────────────────────────────────────────

export function useGetCostTimeSeries(
  workspaceId: string,
  groupBy: CostGroupBy = "day",
  timeRange?: { from?: string; to?: string },
) {
  const params = new URLSearchParams();
  params.set("groupBy", groupBy);
  if (timeRange?.from) params.set("from", timeRange.from);
  if (timeRange?.to) params.set("to", timeRange.to);

  const { data, isLoading, error } = useQuery({
    queryKey: queryKeys.costs.timeSeries(workspaceId, groupBy, timeRange),
    queryFn: async () => {
      const res = await apiClient<{ data: CostTimeSeriesEntry[] }>(
        `/api/workspaces/${workspaceId}/costs/time-series?${params}`,
      );
      return res.data;
    },
    enabled: !!workspaceId,
  });

  return useMemo(
    () => ({
      costTimeSeries: data ?? [],
      costTimeSeriesLoading: isLoading,
      costTimeSeriesError: error,
    }),
    [data, isLoading, error],
  );
}

// ─── Cost by Thread ─────────────────────────────────────────────────────────

export function useGetThreadCosts(threadId: string) {
  const { data, isLoading, error } = useQuery({
    queryKey: queryKeys.costs.thread(threadId),
    queryFn: async () => {
      const res = await apiClient<{ data: ThreadCostSummary }>(
        `/api/threads/${threadId}/costs`,
      );
      return res.data;
    },
    enabled: !!threadId,
  });

  return useMemo(
    () => ({
      threadCosts: data ?? null,
      threadCostsLoading: isLoading,
      threadCostsError: error,
    }),
    [data, isLoading, error],
  );
}
