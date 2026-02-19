"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
  useMemo,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { RealtimeConnection, ConnectionStatus } from "@/lib/websocket";
import {
  createThreadConnection as createThreadConn,
  createUserConnection as createUserConn,
  createSandboxConnection as createSandboxConn,
} from "@/lib/websocket";
import {
  handleQueryInvalidation,
  type QueryInvalidationMessage,
} from "@/lib/query-invalidation";
import {
  handleThreadUpdateCache,
  handleTaskUpdateCache,
  handleSprintUpdateCache,
} from "@/lib/cache-invalidation-map";
import type { ThreadUpdateEvent, TaskUpdateEvent } from "@fennec/realtime";
import { useSession } from "@/api/auth";

// ─── Types ───────────────────────────────────────────────────

interface WebSocketContextValue {
  createThreadConnection: (threadId: string) => RealtimeConnection;
  createUserConnection: () => RealtimeConnection;
  createSandboxConnection: (
    sandboxId: string,
    provider: string,
  ) => RealtimeConnection;
  userConnectionStatus: ConnectionStatus;
  /** Subscribe to the shared user-level connection without creating a new one. */
  subscribeUser: <
    T extends import("@fennec/realtime").RealtimeEvent =
      import("@fennec/realtime").RealtimeEvent,
  >(
    eventType: string,
    callback: import("@/lib/websocket").EventCallback<T>,
  ) => () => void;
}

// ─── Context ─────────────────────────────────────────────────

const WebSocketContext = createContext<WebSocketContextValue | null>(null);

// ─── Provider ────────────────────────────────────────────────

export function WebSocketProvider({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession();
  const token = session?.session?.token ?? "";
  const queryClient = useQueryClient();

  const [userConnectionStatus, setUserConnectionStatus] =
    useState<ConnectionStatus>("disconnected");
  const userConnRef = useRef<RealtimeConnection | null>(null);

  // Manage persistent user connection
  useEffect(() => {
    if (!token) return;

    const conn = createUserConn(token);
    userConnRef.current = conn;

    const unsubStatus = conn.onStatusChange(setUserConnectionStatus);

    // Granular React Query cache invalidation on user-level events
    const unsubThread = conn.subscribe<ThreadUpdateEvent>(
      "thread_update",
      (event) => {
        handleThreadUpdateCache(queryClient, event);
      },
    );
    const unsubTask = conn.subscribe<TaskUpdateEvent>(
      "task_update",
      (event) => {
        handleTaskUpdateCache(queryClient, event);
      },
    );
    const unsubSprint = conn.subscribe("sprint_update", () => {
      handleSprintUpdateCache(queryClient);
    });

    // Server-pushed query invalidation (replaces polling)
    const unsubQueryInvalidation = conn.subscribe<QueryInvalidationMessage>(
      "query_invalidation",
      (msg) => {
        handleQueryInvalidation(queryClient, msg);
      },
    );

    return () => {
      unsubStatus();
      unsubThread();
      unsubTask();
      unsubSprint();
      unsubQueryInvalidation();
      conn.close();
      userConnRef.current = null;
    };
  }, [token, queryClient]);

  // Factory: thread connections (caller manages lifecycle)
  const createThreadConnection = useCallback(
    (threadId: string): RealtimeConnection => {
      return createThreadConn(threadId, token);
    },
    [token],
  );

  // Factory: user connections (for additional user connections if needed)
  const createUserConnection = useCallback((): RealtimeConnection => {
    return createUserConn(token);
  }, [token]);

  // Factory: sandbox connections (caller manages lifecycle)
  const createSandboxConnection = useCallback(
    (sandboxId: string, provider: string): RealtimeConnection => {
      return createSandboxConn(sandboxId, provider, token);
    },
    [token],
  );

  // Subscribe to the shared user connection (no new WS created)
  const subscribeUser = useCallback(
    <
      T extends import("@fennec/realtime").RealtimeEvent =
        import("@fennec/realtime").RealtimeEvent,
    >(
      eventType: string,
      callback: import("@/lib/websocket").EventCallback<T>,
    ): (() => void) => {
      const conn = userConnRef.current;
      if (!conn) return () => {};
      return conn.subscribe<T>(eventType, callback);
    },
    [],
  );

  const value = useMemo<WebSocketContextValue>(
    () => ({
      createThreadConnection,
      createUserConnection,
      createSandboxConnection,
      userConnectionStatus,
      subscribeUser,
    }),
    [
      createThreadConnection,
      createUserConnection,
      createSandboxConnection,
      userConnectionStatus,
      subscribeUser,
    ],
  );

  return (
    <WebSocketContext.Provider value={value}>
      {children}
    </WebSocketContext.Provider>
  );
}

// ─── Hook ────────────────────────────────────────────────────

export function useWebSocket() {
  const ctx = useContext(WebSocketContext);
  if (!ctx)
    throw new Error("useWebSocket must be used within WebSocketProvider");
  return ctx;
}
