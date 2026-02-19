"use client";

import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/client";
import { queryKeys } from "@/api/query-keys";

// ----------------------------------------------------------------------

interface OnboardingStatus {
  completedSteps: string[];
  skippedSteps: string[];
  dismissed: boolean;
  completedAt: string | null;
  totalSteps: number;
  steps: string[];
}

// ----------------------------------------------------------------------

export function useGetOnboardingStatus() {
  const { data, isLoading, error } = useQuery({
    queryKey: queryKeys.onboarding.status(),
    queryFn: async () => {
      const res = await apiClient<{ data: OnboardingStatus }>(
        "/api/onboarding/status",
      );
      return res.data;
    },
  });

  const memoizedValue = useMemo(
    () => ({
      onboarding: data as OnboardingStatus | undefined,
      onboardingLoading: isLoading,
      onboardingError: error,
    }),
    [data, error, isLoading],
  );

  return memoizedValue;
}

// ----------------------------------------------------------------------

export function useCompleteOnboardingStep() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (step: string) => {
      const res = await apiClient("/api/onboarding/complete-step", {
        method: "POST",
        body: JSON.stringify({ step }),
      });
      return res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.onboarding.all() });
    },
  });
}

// ----------------------------------------------------------------------

export function useSkipOnboardingStep() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (step: string) => {
      const res = await apiClient("/api/onboarding/skip-step", {
        method: "POST",
        body: JSON.stringify({ step }),
      });
      return res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.onboarding.all() });
    },
  });
}

// ----------------------------------------------------------------------

export function useDismissOnboarding() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const res = await apiClient("/api/onboarding/dismiss", {
        method: "POST",
      });
      return res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.onboarding.all() });
    },
  });
}
