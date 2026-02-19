"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFennecAuthClient } from "@fennec/auth/client";
import { queryKeys } from "@/api/query-keys";

export const authClient = createFennecAuthClient();

export function useSession() {
  return authClient.useSession();
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: { name: string }) => {
      const res = await authClient.updateUser(data);
      return res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.session() });
    },
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: async (data: {
      currentPassword: string;
      newPassword: string;
      revokeOtherSessions?: boolean;
    }) => {
      const res = await authClient.changePassword(data);
      return res;
    },
  });
}

export function useListSessions() {
  return useQuery({
    queryKey: queryKeys.auth.sessions(),
    queryFn: async () => {
      const res = await authClient.listSessions();
      return res.data ?? [];
    },
  });
}

export function useRevokeSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (token: string) => {
      const res = await authClient.revokeSession({ token });
      return res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.sessions() });
    },
  });
}

export function useRevokeAllSessions() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const res = await authClient.revokeSessions();
      return res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.sessions() });
    },
  });
}

export function useDeleteAccount() {
  return useMutation({
    mutationFn: async () => {
      const res = await authClient.deleteUser();
      return res;
    },
  });
}

export function useLinkSocial() {
  return useMutation({
    mutationFn: async (data: { provider: "github"; callbackURL: string }) => {
      // Direct fetch — the Better Auth client SDK doesn't reliably redirect
      const res = await fetch("/api/auth/link-social", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (json.url) {
        window.location.href = json.url;
      }
      return json;
    },
  });
}

export function useSignIn() {
  return useMutation({
    mutationFn: async (data: { email: string; password: string }) => {
      const res = await authClient.signIn.email(data);
      return res;
    },
  });
}

export function useSignUp() {
  return useMutation({
    mutationFn: async (data: {
      name: string;
      email: string;
      password: string;
    }) => {
      const res = await authClient.signUp.email(data);
      return res;
    },
  });
}

export function useSignOut() {
  return useMutation({
    mutationFn: async () => {
      await authClient.signOut();
    },
  });
}

export function useSignInWithGithub() {
  return useMutation({
    mutationFn: async (callbackURL: string) => {
      const res = await authClient.signIn.social({
        provider: "github",
        callbackURL,
      });
      return res;
    },
  });
}
