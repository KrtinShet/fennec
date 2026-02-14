"use client";

import { useMemo, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Task } from "@/types/task";
import type { SprintWithTasks } from "@/types/sprint";
import type { ActivityEvent } from "@/types/activity";
import type { CostSummary } from "@/types/cost";
import type { AgentRun } from "@/api/mock/data";
import { apiClient, USE_REAL_API } from "@/lib/client";
import {
  getRunningTasksByProject,
  getAgentRunForTask,
  getSprintsByProject,
  getCostsByProject,
  getActivityByProject,
  storeEmitter,
} from "@/api/mock/store";

// ----------------------------------------------------------------------

export function useGetDashboard(projectId: string) {
  const queryClient = useQueryClient();

  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: ["dashboard", projectId],
    queryFn: async () => {
      if (USE_REAL_API) {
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
      }
      // Running tasks with agent runs
      const running = getRunningTasksByProject(projectId).map(
        (t: Task & { workspace_id: string }) => ({
          ...t,
          agentRun: getAgentRunForTask(t.id),
        }),
      );

      // Sprint progress
      const sprintsData = getSprintsByProject(projectId);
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
      const costs = getCostsByProject(projectId);
      const todayCost =
        costs?.timeSeries[costs.timeSeries.length - 1]?.total_usd ?? 0;
      const budgetLimit = costs?.budgetLimit ?? 0;
      const budgetUsedPercent =
        budgetLimit > 0
          ? Math.round(((costs?.summary?.total_usd ?? 0) / budgetLimit) * 100)
          : 0;

      // Recent activity (last 10)
      const activity = getActivityByProject(projectId).slice(0, 10);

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

  // Subscribe to all relevant store changes
  useEffect(() => {
    const unsubs = [
      storeEmitter.on("tasks", () =>
        queryClient.invalidateQueries({ queryKey: ["dashboard", projectId] }),
      ),
      storeEmitter.on("sprints", () =>
        queryClient.invalidateQueries({ queryKey: ["dashboard", projectId] }),
      ),
      storeEmitter.on("activity", () =>
        queryClient.invalidateQueries({ queryKey: ["dashboard", projectId] }),
      ),
    ];
    return () => unsubs.forEach((unsub) => unsub());
  }, [projectId, queryClient]);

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
