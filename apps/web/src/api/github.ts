"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/client";
import { queryKeys } from "@/api/query-keys";

// ─── Types ──────────────────────────────────────────────────────────────────

interface GitHubPR {
  id: string;
  threadId: string | null;
  prNumber: number;
  title: string;
  body: string | null;
  state: "open" | "closed" | "merged";
  headBranch: string;
  baseBranch: string;
  htmlUrl: string;
  draft: boolean;
  installationId: number;
  repoFullName: string;
  createdAt: string;
  updatedAt: string;
}

interface GitHubCheckRun {
  id: string;
  threadId: string | null;
  checkRunId: number;
  name: string;
  status: "queued" | "in_progress" | "completed";
  conclusion: string | null;
  headSha: string;
  htmlUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

interface GitHubInstallation {
  id: number;
  account: string;
  avatarUrl: string | null;
  repositoryCount: number;
}

export interface GitHubRepoItem {
  fullName: string;
  name: string;
  description: string | null;
  language: string | null;
  isPrivate: boolean;
  defaultBranch: string;
  htmlUrl: string;
  updatedAt: string;
  owner: string;
  ownerAvatar: string;
}

// ─── Hooks ──────────────────────────────────────────────────────────────────

export function useGitHubRepos() {
  const { data, isLoading, error } = useQuery({
    queryKey: queryKeys.github.repos(),
    queryFn: async () => {
      const res = await apiClient<{
        data: GitHubRepoItem[] | null;
        error?: string;
      }>("/api/github/repos");
      return res;
    },
  });

  return useMemo(
    () => ({
      repos: (data?.data as GitHubRepoItem[]) ?? [],
      reposLoading: isLoading,
      reposError: error,
      githubNotConnected: data?.error === "github_not_connected",
      tokenExpired: data?.error === "token_expired",
    }),
    [data, error, isLoading],
  );
}

// ----------------------------------------------------------------------

export function useGetPRsForThread(threadId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: queryKeys.github.prs(threadId),
    queryFn: async () => {
      const res = await apiClient<{ data: GitHubPR[] }>(
        `/api/threads/${threadId}/prs`,
      );
      return res.data;
    },
    enabled: !!threadId,
  });

  const memoizedValue = useMemo(
    () => ({
      prs: (data as GitHubPR[]) ?? [],
      prsLoading: isLoading,
      prsError: error,
      prsValidating: isRefetching,
      prsEmpty: !isLoading && !data?.length,
    }),
    [data, error, isLoading, isRefetching],
  );

  return memoizedValue;
}

// ----------------------------------------------------------------------

export function useGetCheckRuns(threadId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: queryKeys.github.checkRuns(threadId),
    queryFn: async () => {
      const res = await apiClient<{ data: GitHubCheckRun[] }>(
        `/api/threads/${threadId}/check-runs`,
      );
      return res.data;
    },
    enabled: !!threadId,
  });

  const memoizedValue = useMemo(
    () => ({
      checkRuns: (data as GitHubCheckRun[]) ?? [],
      checkRunsLoading: isLoading,
      checkRunsError: error,
      checkRunsValidating: isRefetching,
      checkRunsEmpty: !isLoading && !data?.length,
    }),
    [data, error, isLoading, isRefetching],
  );

  return memoizedValue;
}

// ----------------------------------------------------------------------

export function useGetInstallations(workspaceId: string) {
  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: queryKeys.github.installations(workspaceId),
    queryFn: async () => {
      const res = await apiClient<{ data: GitHubInstallation[] }>(
        `/api/workspaces/${workspaceId}/github/installations`,
      );
      return res.data;
    },
    enabled: !!workspaceId,
  });

  const memoizedValue = useMemo(
    () => ({
      installations: (data as GitHubInstallation[]) ?? [],
      installationsLoading: isLoading,
      installationsError: error,
      installationsValidating: isRefetching,
      installationsEmpty: !isLoading && !data?.length,
    }),
    [data, error, isLoading, isRefetching],
  );

  return memoizedValue;
}
