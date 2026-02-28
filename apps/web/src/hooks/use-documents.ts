"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

export function useDocuments(projectId?: string, filter?: { type?: string }) {
  return useQuery({
    queryKey: ["documents", projectId, filter?.type],
    queryFn: () => api.documents.list({ projectId, type: filter?.type }),
    enabled: !!projectId,
  });
}

export function useDocument(id: string) {
  return useQuery({
    queryKey: ["documents", id],
    queryFn: () => api.documents.get(id),
    enabled: !!id,
  });
}

export function useCreateDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { projectId: string; title: string; type: string; content?: string; parentId?: string }) =>
      api.documents.create(data),
    onSuccess: (_data, variables) => {
      void qc.invalidateQueries({ queryKey: ["documents", variables.projectId] });
    },
  });
}

export function useUpdateDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: { title?: string; content?: string; parentId?: string | null } }) =>
      api.documents.update(id, data),
    onSuccess: (doc) => {
      void qc.invalidateQueries({ queryKey: ["documents", doc.projectId] });
      void qc.invalidateQueries({ queryKey: ["documents", doc.id] });
    },
  });
}

export function useDeleteDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.documents.remove(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["documents"] });
    },
  });
}

export function useDocumentVersions(id: string) {
  return useQuery({
    queryKey: ["documents", id, "versions"],
    queryFn: () => api.documents.versions(id),
    enabled: !!id,
  });
}
