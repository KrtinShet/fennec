"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { ActivityEvent } from "@/types/activity";
import { apiClient } from "@/lib/client";

// ----------------------------------------------------------------------

export function useGetActivity(
  projectId: string,
  options?: { limit?: number },
) {
  const limit = options?.limit ?? 50;

  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: ["activity", projectId, limit],
    queryFn: async () => {
      const res = await apiClient<{ data: ActivityEvent[] }>(
        `/api/projects/${projectId}/activity?limit=${limit}`,
      );
      return res.data;
    },
    enabled: !!projectId,
  });

  const memoizedValue = useMemo(
    () => ({
      events: (data as ActivityEvent[]) ?? [],
      eventsLoading: isLoading,
      eventsError: error,
      eventsValidating: isRefetching,
      eventsEmpty: !isLoading && !data?.length,
    }),
    [data, error, isLoading, isRefetching],
  );

  return memoizedValue;
}
