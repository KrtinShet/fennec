"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export function usePRs(projectId?: string) {
  return useQuery({
    queryKey: ["prs", projectId],
    queryFn: () => api.prs.list(projectId),
    refetchInterval: 30_000,
  });
}

export function usePR(groupId: string) {
  return useQuery({
    queryKey: ["prs", groupId],
    queryFn: () => api.prs.get(groupId),
    enabled: !!groupId,
    refetchInterval: 30_000,
  });
}

export function usePRDiff(groupId: string, enabled = false) {
  return useQuery({
    queryKey: ["prs", groupId, "diff"],
    queryFn: () => api.prs.diff(groupId),
    enabled: !!groupId && enabled,
    refetchOnWindowFocus: false,
  });
}

export function usePRChecks(groupId: string) {
  return useQuery({
    queryKey: ["prs", groupId, "checks"],
    queryFn: () => api.prs.checks(groupId),
    enabled: !!groupId,
    refetchInterval: 60_000,
  });
}
