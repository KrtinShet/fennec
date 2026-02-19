"use client";

import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/client";
import { queryKeys } from "@/api/query-keys";

// ----------------------------------------------------------------------

interface KnowledgeDocument {
  id: string;
  workspaceId: string;
  projectId: string | null;
  title: string;
  content: string;
  contentType: "markdown" | "text";
  metadata: Record<string, unknown>;
  tokenCount: number;
  createdAt: string;
  updatedAt: string;
}

// ----------------------------------------------------------------------

export function useGetDocuments(
  workspaceId: string,
  projectId?: string | null,
) {
  const queryParams = projectId ? `?projectId=${projectId}` : "";
  const { data, isLoading, error, isRefetching, refetch } = useQuery({
    queryKey: queryKeys.knowledge.list(workspaceId, projectId ?? undefined),
    queryFn: async () => {
      const res = await apiClient<{ data: KnowledgeDocument[] }>(
        `/api/workspaces/${workspaceId}/knowledge${queryParams}`,
      );
      return res.data;
    },
    enabled: !!workspaceId,
  });

  const memoizedValue = useMemo(
    () => ({
      documents: (data as KnowledgeDocument[]) ?? [],
      documentsLoading: isLoading,
      documentsError: error,
      documentsValidating: isRefetching,
      documentsEmpty: !isLoading && !data?.length,
      documentsRefetch: refetch,
    }),
    [data, error, isLoading, isRefetching, refetch],
  );

  return memoizedValue;
}

// ----------------------------------------------------------------------

export function useCreateDocument(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      title: string;
      content: string;
      contentType?: "markdown" | "text";
      projectId?: string | null;
      metadata?: Record<string, unknown>;
    }) => {
      const res = await apiClient<{ data: KnowledgeDocument }>(
        `/api/workspaces/${workspaceId}/knowledge`,
        {
          method: "POST",
          body: JSON.stringify(data),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.knowledge.byWorkspace(workspaceId),
      });
    },
  });
}

// ----------------------------------------------------------------------

export function useUpdateDocument(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      documentId,
      updates,
    }: {
      documentId: string;
      updates: Partial<
        Pick<
          KnowledgeDocument,
          "title" | "content" | "contentType" | "metadata"
        >
      >;
    }) => {
      const res = await apiClient<{ data: KnowledgeDocument }>(
        `/api/workspaces/${workspaceId}/knowledge/${documentId}`,
        {
          method: "PUT",
          body: JSON.stringify(updates),
        },
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.knowledge.byWorkspace(workspaceId),
      });
    },
  });
}

// ----------------------------------------------------------------------

export function useDeleteDocument(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (documentId: string) => {
      await apiClient<{ data: { success: boolean } }>(
        `/api/workspaces/${workspaceId}/knowledge/${documentId}`,
        { method: "DELETE" },
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.knowledge.byWorkspace(workspaceId),
      });
    },
  });
}

// ----------------------------------------------------------------------

export function useSearchDocuments(workspaceId: string, query: string) {
  const { data, isLoading, error, isRefetching, refetch } = useQuery({
    queryKey: queryKeys.knowledge.search(workspaceId, query),
    queryFn: async () => {
      const res = await apiClient<{ data: KnowledgeDocument[] }>(
        `/api/workspaces/${workspaceId}/knowledge/search?q=${encodeURIComponent(query)}`,
      );
      return res.data;
    },
    enabled: !!workspaceId && !!query,
  });

  const memoizedValue = useMemo(
    () => ({
      results: (data as KnowledgeDocument[]) ?? [],
      searchLoading: isLoading,
      searchError: error,
      searchValidating: isRefetching,
      searchEmpty: !isLoading && !data?.length,
      searchRefetch: refetch,
    }),
    [data, error, isLoading, isRefetching, refetch],
  );

  return memoizedValue;
}
