"use client";

import { useMemo, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { CostSummary } from "@/types/cost";
import type { CostTimeSeriesPoint, TaskCost } from "@/api/mock/data";
import { getCostsByProject, storeEmitter } from "@/api/mock/store";

// ----------------------------------------------------------------------

export function useGetCosts(projectId: string) {
  const queryClient = useQueryClient();

  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: ["costs", projectId],
    queryFn: () => getCostsByProject(projectId),
    enabled: !!projectId,
  });

  // Re-aggregate when tasks change (costs derived from task data)
  useEffect(() => {
    return storeEmitter.on("tasks", () => {
      queryClient.invalidateQueries({ queryKey: ["costs", projectId] });
    });
  }, [projectId, queryClient]);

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
