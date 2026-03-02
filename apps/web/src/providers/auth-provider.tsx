"use client";

import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api, setStoredToken, setStoredRefreshToken } from "@/lib/api";
import type { AuthUser } from "@/lib/types";

const DEFAULT_ADMIN_USER: AuthUser = {
  id: "local-admin",
  email: "admin@localhost",
  name: "Local Admin",
  orgId: "local",
  role: "owner",
};

export interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  authEnabled: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name: string) => Promise<void>;
  logout: () => void;
  refreshToken: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authEnabled, setAuthEnabled] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const health = await api.health();

        if (cancelled) return;

        if (!health.authEnabled) {
          setAuthEnabled(false);
          setUser(DEFAULT_ADMIN_USER);
          setIsLoading(false);
          return;
        }

        setAuthEnabled(true);

        try {
          const me = await api.auth.me();
          if (!cancelled) setUser(me);
        } catch {
          // Not authenticated — user stays null
          if (!cancelled) setUser(null);
        }
      } catch {
        // Health check failed — assume local mode
        if (!cancelled) {
          setAuthEnabled(false);
          setUser(DEFAULT_ADMIN_USER);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const result = await api.auth.login(email, password);
    setStoredToken(result.token);
    setStoredRefreshToken(result.refreshToken);
    setUser(result.user);
  }, []);

  const register = useCallback(
    async (email: string, password: string, name: string) => {
      const result = await api.auth.register(email, password, name);
      setStoredToken(result.token);
      setStoredRefreshToken(result.refreshToken);
      setUser(result.user);
    },
    [],
  );

  const logout = useCallback(() => {
    setStoredToken(null);
    setStoredRefreshToken(null);
    setUser(null);
    if (typeof window !== "undefined" && authEnabled) {
      window.location.href = "/login";
    }
  }, [authEnabled]);

  const refreshToken = useCallback(async () => {
    const result = await api.auth.refresh();
    setStoredToken(result.token);
    setStoredRefreshToken(result.refreshToken);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: user !== null,
      isLoading,
      authEnabled,
      login,
      register,
      logout,
      refreshToken,
    }),
    [user, isLoading, authEnabled, login, register, logout, refreshToken],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
