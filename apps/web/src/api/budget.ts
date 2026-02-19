"use client";

import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/client";
import { queryKeys } from "@/api/query-keys";

// ─── Types ──────────────────────────────────────────────────────────────────

interface BudgetUtilization {
  daily: { spent: number; limit: number | null; percent: number };
  weekly: { spent: number; limit: number | null; percent: number };
  monthly: { spent: number; limit: number | null; percent: number };
  isExceeded: boolean;
  warningLevel: "ok" | "warning" | "critical" | "exceeded";
}

interface UpdateBudgetParams {
  workspaceId: string;
  budgetDailyUsd?: number | null;
  budgetWeeklyUsd?: number | null;
  budgetMonthlyUsd?: number | null;
  budgetHardStop?: boolean;
  budgetAutoDowngrade?: boolean;
}

// ─── Get Budget ─────────────────────────────────────────────────────────────

export function useGetBudget(workspaceId: string) {
  const { data, isLoading, error } = useQuery({
    queryKey: queryKeys.budget.detail(workspaceId),
    queryFn: async () => {
      const res = await apiClient<{ data: BudgetUtilization }>(
        `/api/workspaces/${workspaceId}/budget`,
      );
      return res.data;
    },
    enabled: !!workspaceId,
  });

  return useMemo(
    () => ({
      budget: data ?? null,
      budgetLoading: isLoading,
      budgetError: error,
    }),
    [data, isLoading, error],
  );
}

// ─── Update Budget ──────────────────────────────────────────────────────────

export function useUpdateBudget() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: UpdateBudgetParams) => {
      const { workspaceId, ...body } = params;
      const res = await apiClient<{ data: unknown; message: string }>(
        `/api/workspaces/${workspaceId}/budget`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      return res;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.budget.detail(variables.workspaceId),
      });
    },
  });
}
