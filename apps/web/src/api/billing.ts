"use client";

import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/client";
import { queryKeys } from "@/api/query-keys";
import type {
  CreditBalance,
  CreditTransaction,
  Subscription,
  SubscriptionTier,
  TierLimits,
  UsageReport,
  UsageGranularity,
} from "@fennec/types";

// ─── Credit Balance ─────────────────────────────────────────────────────────

export function useGetCreditBalance() {
  const { data, isLoading, error } = useQuery({
    queryKey: queryKeys.billing.creditBalance(),
    queryFn: async () => {
      const res = await apiClient<{
        data: CreditBalance & { recentTransactions: CreditTransaction[] };
      }>("/api/credits/balance");
      return res.data;
    },
  });

  return useMemo(
    () => ({
      balance: data?.balance ?? 0,
      autoReloadEnabled: data?.autoReloadEnabled ?? false,
      autoReloadThreshold: data?.autoReloadThreshold ?? 10,
      autoReloadAmount: data?.autoReloadAmount ?? 100,
      recentTransactions: data?.recentTransactions ?? [],
      creditBalanceLoading: isLoading,
      creditBalanceError: error,
    }),
    [data, isLoading, error],
  );
}

// ─── Credit History ─────────────────────────────────────────────────────────

export function useGetCreditHistory(limit = 20) {
  const { data, isLoading, error } = useQuery({
    queryKey: queryKeys.billing.creditHistory(limit),
    queryFn: async () => {
      const res = await apiClient<{
        data: CreditBalance & { recentTransactions: CreditTransaction[] };
      }>("/api/credits/balance");
      return res.data.recentTransactions;
    },
  });

  return useMemo(
    () => ({
      transactions: data ?? [],
      transactionsLoading: isLoading,
      transactionsError: error,
    }),
    [data, isLoading, error],
  );
}

// ─── Purchase Credits ───────────────────────────────────────────────────────

export function usePurchaseCredits() {
  return useMutation({
    mutationFn: async (packageId: string) => {
      const res = await apiClient<{ data: { url: string } }>(
        "/api/credits/purchase",
        {
          method: "POST",
          body: JSON.stringify({ packageId }),
        },
      );
      return res.data;
    },
  });
}

// ─── Subscription ───────────────────────────────────────────────────────────

interface SubscriptionData {
  tier: SubscriptionTier;
  status: string;
  limits: TierLimits;
  features: string[];
  subscription: Subscription | null;
}

export function useGetSubscription(workspaceId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: queryKeys.billing.subscription(workspaceId),
    queryFn: async () => {
      const res = await apiClient<{ data: SubscriptionData }>(
        `/api/billing/subscription?workspaceId=${workspaceId}`,
      );
      return res.data;
    },
    enabled: !!workspaceId,
  });

  return useMemo(
    () => ({
      subscription: data ?? null,
      subscriptionLoading: isLoading,
      subscriptionError: error,
      subscriptionValidating: isRefetching,
    }),
    [data, isLoading, error, isRefetching],
  );
}

export function useCreateCheckout() {
  return useMutation({
    mutationFn: async (data: {
      priceId: string;
      workspaceId: string;
      successUrl?: string;
      cancelUrl?: string;
    }) => {
      const res = await apiClient<{ data: { url: string } }>(
        "/api/billing/checkout",
        { method: "POST", body: JSON.stringify(data) },
      );
      return res.data;
    },
  });
}

export function useCreatePortalSession() {
  return useMutation({
    mutationFn: async (data: { workspaceId: string }) => {
      const res = await apiClient<{ data: { url: string } }>(
        "/api/billing/portal",
        { method: "POST", body: JSON.stringify(data) },
      );
      return res.data;
    },
  });
}

// ─── Usage Report ───────────────────────────────────────────────────────────

export function useGetUsageReport(
  workspaceId: string,
  options?: {
    startDate?: string;
    endDate?: string;
    granularity?: UsageGranularity;
  },
) {
  const params = new URLSearchParams();
  params.set("workspaceId", workspaceId);
  if (options?.startDate) params.set("startDate", options.startDate);
  if (options?.endDate) params.set("endDate", options.endDate);
  if (options?.granularity) params.set("granularity", options.granularity);

  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: queryKeys.billing.usageReport(workspaceId, options ?? {}),
    queryFn: async () => {
      const res = await apiClient<{ data: UsageReport }>(
        `/api/usage/report?${params}`,
      );
      return res.data;
    },
    enabled: !!workspaceId,
  });

  return useMemo(
    () => ({
      usageReport: data ?? null,
      usageReportLoading: isLoading,
      usageReportError: error,
      usageReportValidating: isRefetching,
    }),
    [data, isLoading, error, isRefetching],
  );
}

// ─── Auto-Reload Settings ───────────────────────────────────────────────────

export function useUpdateAutoReload() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (settings: {
      enabled?: boolean;
      threshold?: number;
      amount?: number;
    }) => {
      const res = await apiClient<{ data: CreditBalance }>(
        "/api/credits/auto-reload",
        {
          method: "PUT",
          body: JSON.stringify(settings),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.billing.creditBalance(),
      });
    },
  });
}
