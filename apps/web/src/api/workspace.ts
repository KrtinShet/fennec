"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { MOCK_WORKSPACES, type ExtendedWorkspace } from "@/api/mock/data";

// ----------------------------------------------------------------------

export function useGetWorkspaces() {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: ["workspaces"],
    queryFn: () => MOCK_WORKSPACES,
    staleTime: Infinity,
  });

  const memoizedValue = useMemo(
    () => ({
      workspaces: (data as ExtendedWorkspace[]) ?? [],
      workspacesLoading: isLoading,
      workspacesError: error,
      workspacesValidating: isRefetching,
      workspacesEmpty: !isLoading && !data?.length,
    }),
    [data, error, isLoading, isRefetching],
  );

  return memoizedValue;
}
