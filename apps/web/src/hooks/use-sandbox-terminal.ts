"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useWebSocket } from "@/contexts/websocket-context";
import type { RealtimeConnection, ConnectionStatus } from "@/lib/websocket";
import type {
  SandboxPtyOutputEvent,
  SandboxPtyConnectedEvent,
  SandboxPtyDisconnectedEvent,
} from "@fennec/realtime";

// ─── Types ────────────────────────────────────────────────────

export type TerminalConnectionState =
  | "disconnected"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "error";

export interface UseSandboxTerminalOptions {
  sandboxId: string | null;
  sandboxProvider: string | null;
  threadId: string;
  enabled?: boolean;
}

export interface UseSandboxTerminalReturn {
  connectionState: TerminalConnectionState;
  connect: () => void;
  disconnect: () => void;
  sendInput: (data: string) => void;
  resize: (cols: number, rows: number) => void;
  onData: (callback: (data: string) => void) => () => void;
  onDisconnected: (
    callback: (reason: string, message?: string) => void,
  ) => () => void;
}

// ─── Constants ────────────────────────────────────────────────

const KEEPALIVE_INTERVAL_MS = 60_000; // 1 minute

// ─── Hook ─────────────────────────────────────────────────────

export function useSandboxTerminal({
  sandboxId,
  sandboxProvider,
  threadId,
  enabled = true,
}: UseSandboxTerminalOptions): UseSandboxTerminalReturn {
  const { createSandboxConnection } = useWebSocket();
  const [connectionState, setConnectionState] =
    useState<TerminalConnectionState>("disconnected");

  const dataCallbacks = useRef(new Set<(data: string) => void>());
  const disconnectCallbacks = useRef(
    new Set<(reason: string, message?: string) => void>(),
  );
  const keepaliveTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const connectionRef = useRef<RealtimeConnection | null>(null);
  const cleanupsRef = useRef<Array<() => void>>([]);

  // ── Keepalive ───────────────────────────────────────────────

  const startKeepalive = useCallback(() => {
    if (keepaliveTimer.current) return;
    keepaliveTimer.current = setInterval(async () => {
      try {
        const apiUrl =
          process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
        await fetch(`${apiUrl}/api/threads/${threadId}/sandbox/keepalive`, {
          method: "POST",
          credentials: "include",
        });
      } catch {
        // keepalive failure is non-fatal
      }
    }, KEEPALIVE_INTERVAL_MS);
  }, [threadId]);

  const stopKeepalive = useCallback(() => {
    if (keepaliveTimer.current) {
      clearInterval(keepaliveTimer.current);
      keepaliveTimer.current = null;
    }
  }, []);

  // ── Connect ─────────────────────────────────────────────────

  const connect = useCallback(() => {
    if (!sandboxId || !sandboxProvider || !enabled) return;
    if (connectionRef.current) return; // already connected

    setConnectionState("connecting");

    const connection = createSandboxConnection(sandboxId, sandboxProvider);
    connectionRef.current = connection;

    const cleanups: Array<() => void> = [];

    // Subscribe to PTY output
    cleanups.push(
      connection.subscribe<SandboxPtyOutputEvent>(
        "sandbox_pty_output",
        (event) => {
          for (const cb of dataCallbacks.current) {
            cb(event.data);
          }
        },
      ),
    );

    // Subscribe to PTY connected
    cleanups.push(
      connection.subscribe<SandboxPtyConnectedEvent>(
        "sandbox_pty_connected",
        () => {
          setConnectionState("connected");
          startKeepalive();
        },
      ),
    );

    // Subscribe to PTY disconnected
    cleanups.push(
      connection.subscribe<SandboxPtyDisconnectedEvent>(
        "sandbox_pty_disconnected",
        (event) => {
          setConnectionState("disconnected");
          stopKeepalive();
          for (const cb of disconnectCallbacks.current) {
            cb(event.reason, event.message);
          }
        },
      ),
    );

    // Track connection status
    cleanups.push(
      connection.onStatusChange((status: ConnectionStatus) => {
        if (status === "connected") {
          setConnectionState("connected");
        } else if (status === "reconnecting") {
          setConnectionState("reconnecting");
        } else if (status === "error") {
          setConnectionState("error");
          stopKeepalive();
        } else if (status === "disconnected") {
          setConnectionState("disconnected");
          stopKeepalive();
        }
      }),
    );

    cleanupsRef.current = cleanups;
  }, [
    sandboxId,
    sandboxProvider,
    enabled,
    createSandboxConnection,
    startKeepalive,
    stopKeepalive,
  ]);

  // ── Disconnect ──────────────────────────────────────────────

  const disconnect = useCallback(() => {
    for (const cleanup of cleanupsRef.current) {
      cleanup();
    }
    cleanupsRef.current = [];

    if (connectionRef.current) {
      connectionRef.current.close();
      connectionRef.current = null;
    }

    stopKeepalive();
    setConnectionState("disconnected");
  }, [stopKeepalive]);

  // ── Send input ──────────────────────────────────────────────

  const sendInput = useCallback((_data: string) => {
    // Input forwarding is handled by the WebSocket channel
    // The server-side sandbox channel handler receives user input
    // and forwards it to the PTY stdin
    // TODO: implement once server-side PTY I/O proxy is wired
  }, []);

  // ── Resize ──────────────────────────────────────────────────

  const resize = useCallback((_cols: number, _rows: number) => {
    // Resize events sent via the WebSocket channel
    // TODO: implement once server-side PTY resize handler is wired
  }, []);

  // ── Callback registration ──────────────────────────────────

  const onData = useCallback((callback: (data: string) => void) => {
    dataCallbacks.current.add(callback);
    return () => {
      dataCallbacks.current.delete(callback);
    };
  }, []);

  const onDisconnected = useCallback(
    (callback: (reason: string, message?: string) => void) => {
      disconnectCallbacks.current.add(callback);
      return () => {
        disconnectCallbacks.current.delete(callback);
      };
    },
    [],
  );

  // ── Cleanup on unmount ─────────────────────────────────────

  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return {
    connectionState,
    connect,
    disconnect,
    sendInput,
    resize,
    onData,
    onDisconnected,
  };
}
