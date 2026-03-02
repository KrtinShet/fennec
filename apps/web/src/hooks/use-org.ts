"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/hooks/use-auth";

/* ─── Organization Queries ─────────────────────────────── */

export function useOrgs() {
  return useQuery({
    queryKey: ["orgs"],
    queryFn: () => api.orgs.list(),
  });
}

export function useOrg(id: string) {
  return useQuery({
    queryKey: ["orgs", id],
    queryFn: () => api.orgs.get(id),
    enabled: !!id,
  });
}

export function useCurrentOrg() {
  const { user } = useAuth();
  return useOrg(user?.orgId ?? "");
}

/* ─── Members ──────────────────────────────────────────── */

export function useOrgMembers(orgId: string) {
  return useQuery({
    queryKey: ["orgs", orgId, "members"],
    queryFn: () => api.orgs.listMembers(orgId),
    enabled: !!orgId,
  });
}

export function useInviteMember() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ orgId, email, role }: { orgId: string; email: string; role: string }) =>
      api.orgs.addMember(orgId, { email, role }),
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: ["orgs", vars.orgId, "members"] });
    },
  });
}

export function useUpdateMemberRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ orgId, memberId, role }: { orgId: string; memberId: string; role: string }) =>
      api.orgs.updateMemberRole(orgId, memberId, role),
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: ["orgs", vars.orgId, "members"] });
    },
  });
}

export function useRemoveMember() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ orgId, memberId }: { orgId: string; memberId: string }) =>
      api.orgs.removeMember(orgId, memberId),
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: ["orgs", vars.orgId, "members"] });
    },
  });
}

/* ─── API Keys ─────────────────────────────────────────── */

export function useApiKeys(orgId: string) {
  return useQuery({
    queryKey: ["orgs", orgId, "api-keys"],
    queryFn: () => api.orgs.listApiKeys(orgId),
    enabled: !!orgId,
  });
}

export function useCreateApiKey() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ orgId, name, expiresInDays }: { orgId: string; name: string; expiresInDays?: number }) =>
      api.orgs.createApiKey(orgId, { name, expiresInDays }),
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: ["orgs", vars.orgId, "api-keys"] });
    },
  });
}

export function useDeleteApiKey() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ orgId, keyId }: { orgId: string; keyId: string }) =>
      api.orgs.deleteApiKey(orgId, keyId),
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: ["orgs", vars.orgId, "api-keys"] });
    },
  });
}
