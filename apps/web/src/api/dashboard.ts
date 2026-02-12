"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Task } from "@/types/task";
import type { SprintWithTasks } from "@/types/sprint";
import type { ActivityEvent } from "@/types/activity";
import type { CostSummary } from "@/types/cost";
import {
  type AgentRun,
  getRunningTasksForProject,
  getAgentRunForTask,
  getSprintsForProject,
  getCostsForProject,
  getActivityForProject,
} from "@/api/mock/data";

// ----------------------------------------------------------------------

export function useGetDashboard(projectId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: ["dashboard", projectId],
    queryFn: () => {
      // Running tasks with agent runs
      const running = getRunningTasksForProject(projectId).map(
        (t: Task & { workspace_id: string }) => ({
          ...t,
          agentRun: getAgentRunForTask(t.id),
        }),
      );

      // Sprint progress
      const sprintsData = getSprintsForProject(projectId);
      const activeSprint =
        sprintsData.find((s: SprintWithTasks) => s.status === "active") ?? null;
      const completedCount = activeSprint
        ? activeSprint.tasks.filter(
            (t: {
              id: string;
              title: string;
              status: string;
              priority: string;
            }) => t.status === "done",
          ).length
        : 0;
      const totalCount = activeSprint ? activeSprint.tasks.length : 0;

      // Cost burn
      const costs = getCostsForProject(projectId);
      const todayCost =
        costs?.timeSeries[costs.timeSeries.length - 1]?.total_usd ?? 0;
      const budgetLimit = costs?.budgetLimit ?? 0;
      const budgetUsedPercent =
        budgetLimit > 0
          ? Math.round(((costs?.summary?.total_usd ?? 0) / budgetLimit) * 100)
          : 0;

      // Recent activity (last 10)
      const activity = getActivityForProject(projectId)
        .sort(
          (a: ActivityEvent, b: ActivityEvent) =>
            new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
        )
        .slice(0, 10);

      return {
        runningTasks: running,
        sprintProgress: {
          active: activeSprint,
          completedCount,
          totalCount,
          percentage:
            totalCount > 0
              ? Math.round((completedCount / totalCount) * 100)
              : 0,
        },
        costBurn: {
          summary: costs?.summary ?? null,
          todayCost,
          budgetLimit,
          budgetUsedPercent,
        },
        recentActivity: activity,
      };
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
