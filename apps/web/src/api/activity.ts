"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { ActivityEvent } from "@/types/activity";
import { getActivityForProject } from "@/api/mock/data";

// ----------------------------------------------------------------------

export function useGetActivity(projectId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: ["activity", projectId],
    queryFn: () => getActivityForProject(projectId),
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
