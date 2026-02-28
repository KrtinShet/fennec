"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export function useObservabilityDashboard(projectId?: string) {
  return useQuery({
    queryKey: ["observability", "dashboard", projectId],
    queryFn: () => api.observability.dashboard(projectId),
    refetchInterval: 10_000,
  });
}

export function useAgentWorkload() {
  return useQuery({
    queryKey: ["observability", "agentWorkload"],
    queryFn: () => api.observability.agentWorkload(),
    refetchInterval: 5_000,
  });
}

export function useTaskTimeline(taskId: string | null) {
  return useQuery({
    queryKey: ["observability", "timeline", taskId],
    queryFn: () => api.observability.taskTimeline(taskId!),
    enabled: !!taskId,
  });
}

export function useCycleTimeStats(projectId?: string, days?: number) {
  return useQuery({
    queryKey: ["observability", "cycleTime", projectId, days],
    queryFn: () => api.observability.cycleTime(projectId, days),
  });
}

export function useVelocityTrend(projectId?: string, days?: number) {
  return useQuery({
    queryKey: ["observability", "velocity", projectId, days],
    queryFn: () => api.observability.velocity(projectId, days),
    refetchInterval: 30_000,
  });
}

export function useCostTimeseries(projectId?: string, period?: string, days?: number) {
  return useQuery({
    queryKey: ["observability", "costTimeseries", projectId, period, days],
    queryFn: () => api.observability.costTimeseries(projectId, period, days),
  });
}
