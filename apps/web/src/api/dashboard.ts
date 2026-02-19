"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Task } from "@/types/task";
import type { SprintWithTasks } from "@/types/sprint";
import type { ActivityEvent } from "@/types/activity";
import type { CostSummary } from "@/types/cost";
import type { AgentRun } from "@/types/agent";
import { apiClient } from "@/lib/client";
import { queryKeys } from "@/api/query-keys";

// ----------------------------------------------------------------------

export function useGetDashboard(projectId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: queryKeys.dashboard.detail(projectId),
    queryFn: async () => {
      const res = await apiClient<{
        data: {
          runningTasks: (Task & {
            workspace_id: string;
            agentRun?: AgentRun;
          })[];
          sprintProgress: {
            active: SprintWithTasks | null;
            completedCount: number;
            totalCount: number;
            percentage: number;
          };
          costBurn: {
            summary: CostSummary | null;
            todayCost: number;
            budgetLimit: number;
            budgetUsedPercent: number;
          };
          recentActivity: ActivityEvent[];
        };
      }>(`/api/projects/${projectId}/dashboard`);
      return res.data;
    },
    enabled: !!projectId,
  });

  const memoizedValue = useMemo(
    () => ({
      runningTasks:
        (data?.runningTasks as (Task & {
          workspace_id: string;
          agentRun?: AgentRun;
        })[]) ?? [],
      sprintProgress: data?.sprintProgress ?? {
        active: null,
        completedCount: 0,
        totalCount: 0,
        percentage: 0,
      },
      costBurn: data?.costBurn ?? {
        summary: null as CostSummary | null,
        todayCost: 0,
        budgetLimit: 0,
        budgetUsedPercent: 0,
      },
      recentActivity: (data?.recentActivity as ActivityEvent[]) ?? [],
      dashboardLoading: isLoading,
      dashboardError: error,
      dashboardValidating: isRefetching,
    }),
    [data, error, isLoading, isRefetching],
  );

  return memoizedValue;
}
