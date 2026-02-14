"use client";

import { useMemo, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { ActivityEvent } from "@/types/activity";
import { getActivityByProject, storeEmitter } from "@/api/mock/store";
import { apiClient, USE_REAL_API } from "@/lib/client";

// ----------------------------------------------------------------------

export function useGetActivity(
  projectId: string,
  options?: { limit?: number },
) {
  const queryClient = useQueryClient();
  const limit = options?.limit ?? 50;

  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: ["activity", projectId, limit],
    queryFn: async () => {
      if (USE_REAL_API) {
        const res = await apiClient<{ data: ActivityEvent[] }>(
          `/api/projects/${projectId}/activity?limit=${limit}`,
        );
        return res.data;
      }
      return getActivityByProject(projectId).slice(0, limit);
    },
    enabled: !!projectId,
  });

  useEffect(() => {
    return storeEmitter.on("activity", () => {
      queryClient.invalidateQueries({ queryKey: ["activity", projectId] });
    });
  }, [projectId, queryClient]);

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
