"use client";

import { useContext } from "react";
import { AuthContext, type AuthContextValue } from "@/providers/auth-provider";
import { ROLE_HIERARCHY, type Role } from "@/lib/types";

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}

export function usePermissions(minimumRole: Role): {
  allowed: boolean;
  reason?: string;
} {
  const { user } = useAuth();

  if (!user) {
    return { allowed: false, reason: "Not authenticated" };
  }

  const userLevel = ROLE_HIERARCHY[user.role];
  const requiredLevel = ROLE_HIERARCHY[minimumRole];

  if (userLevel >= requiredLevel) {
    return { allowed: true };
  }

  return {
    allowed: false,
    reason: `Requires ${minimumRole} role`,
  };
}
