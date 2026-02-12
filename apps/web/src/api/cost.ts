"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { CostSummary } from "@/types/cost";
import {
  getCostsForProject,
  type CostTimeSeriesPoint,
  type TaskCost,
} from "@/api/mock/data";

// ----------------------------------------------------------------------

export function useGetCosts(projectId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: ["costs", projectId],
    queryFn: () => getCostsForProject(projectId),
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
