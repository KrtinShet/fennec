"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { XtermTerminalHandle } from "@/components/terminal/xterm-terminal";

/* ─── Types ──────────────────────────────────────────────── */

type TerminalStatus = "connecting" | "connected" | "disconnected" | "error";

interface TerminalConnectedMessage {
  type: "terminal-connected";
  sessionId: string;
  pid?: number;
  shell?: string;
  cwd?: string;
}

interface TerminalOutputMessage {
  type: "terminal-output";
  data: string;
}

interface TerminalExitedMessage {
  type: "terminal-exited";
  code?: number;
}

interface PingMessage {
  type: "ping";
}

type IncomingMessage =
  | TerminalConnectedMessage
  | TerminalOutputMessage
  | TerminalExitedMessage
  | PingMessage;

export interface TerminalSessionInfo {
  pid?: number;
  shell?: string;
  cwd?: string;
}

export interface UseTerminalOptions {
  cwd?: string;
  autoConnect?: boolean;
}

export interface UseTerminalReturn {
  terminalRef: React.RefObject<XtermTerminalHandle | null>;
  status: TerminalStatus;
  sessionId: string | null;
  sessionInfo: TerminalSessionInfo;
  connect: () => void;
  disconnect: () => void;
  onData: (data: string) => void;
  onResize: (cols: number, rows: number) => void;
}

/* ─── Constants ──────────────────────────────────────────── */

const MAX_RECONNECT_ATTEMPTS = 3;
const RECONNECT_DELAY_MS = 2000;

function getDaemonWsUrl(): string {
  const daemonUrl =
    process.env.NEXT_PUBLIC_DAEMON_URL ?? "http://localhost:4567";
  return daemonUrl.replace(/^http/, "ws");
}

/* ─── Hook ───────────────────────────────────────────────── */

export function useTerminal(
  options: UseTerminalOptions = {},
): UseTerminalReturn {
  const { cwd, autoConnect = true } = options;

  const terminalRef = useRef<XtermTerminalHandle | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const reconnectAttemptsRef = useRef(0);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const intentionalDisconnectRef = useRef(false);

  const [status, setStatus] = useState<TerminalStatus>("disconnected");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessionInfo, setSessionInfo] = useState<TerminalSessionInfo>({});

  /* ─── Send helper ────────────────────────────────────── */

  const send = useCallback((msg: Record<string, unknown>) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  /* ─── Data/resize callbacks for XtermTerminal ────────── */

  const onData = useCallback(
    (data: string) => {
      send({
        type: "terminal-input",
        sessionId: sessionIdRef.current,
        data,
      });
    },
    [send],
  );

  const onResize = useCallback(
    (cols: number, rows: number) => {
      send({
        type: "terminal-resize",
        sessionId: sessionIdRef.current,
        cols,
        rows,
      });
    },
    [send],
  );

  /* ─── Connect ────────────────────────────────────────── */

  const connect = useCallback(() => {
    // Don't reconnect if already open or connecting
    if (
      wsRef.current?.readyState === WebSocket.OPEN ||
      wsRef.current?.readyState === WebSocket.CONNECTING
    ) {
      return;
    }

    intentionalDisconnectRef.current = false;
    setStatus("connecting");

    const wsUrl = `${getDaemonWsUrl()}/ws/terminal`;
    const ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      reconnectAttemptsRef.current = 0;

      // Send connect message with initial dimensions
      const cols = terminalRef.current?.cols() ?? 80;
      const rows = terminalRef.current?.rows() ?? 24;

      ws.send(
        JSON.stringify({
          type: "terminal-connect",
          cols,
          rows,
          cwd,
        }),
      );
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data as string) as IncomingMessage;

        switch (msg.type) {
          case "terminal-connected": {
            sessionIdRef.current = msg.sessionId;
            setSessionId(msg.sessionId);
            setSessionInfo({
              pid: msg.pid,
              shell: msg.shell,
              cwd: msg.cwd,
            });
            setStatus("connected");
            terminalRef.current?.focus();
            break;
          }
          case "terminal-output": {
            terminalRef.current?.write(msg.data);
            break;
          }
          case "terminal-exited": {
            sessionIdRef.current = null;
            setSessionId(null);
            setStatus("disconnected");
            terminalRef.current?.writeMessage(
              `\r\nProcess exited${msg.code !== undefined ? ` with code ${msg.code}` : ""}`,
            );
            break;
          }
          case "ping": {
            send({ type: "pong" });
            break;
          }
        }
      } catch {
        // Ignore malformed messages
      }
    };

    ws.onclose = () => {
      wsRef.current = null;

      if (intentionalDisconnectRef.current) {
        setStatus("disconnected");
        return;
      }

      // Auto-reconnect logic
      if (reconnectAttemptsRef.current < MAX_RECONNECT_ATTEMPTS) {
        setStatus("connecting");
        reconnectAttemptsRef.current++;
        reconnectTimerRef.current = setTimeout(() => {
          connect();
        }, RECONNECT_DELAY_MS);
      } else {
        setStatus("error");
      }
    };

    ws.onerror = () => {
      ws.close();
    };

    wsRef.current = ws;
  }, [cwd, send]);

  /* ─── Disconnect ─────────────────────────────────────── */

  const disconnect = useCallback(() => {
    intentionalDisconnectRef.current = true;

    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }

    if (wsRef.current) {
      if (
        sessionIdRef.current &&
        wsRef.current.readyState === WebSocket.OPEN
      ) {
        wsRef.current.send(
          JSON.stringify({
            type: "terminal-disconnect",
            sessionId: sessionIdRef.current,
          }),
        );
      }
      wsRef.current.close();
      wsRef.current = null;
    }

    sessionIdRef.current = null;
    setSessionId(null);
    setSessionInfo({});
    setStatus("disconnected");
    reconnectAttemptsRef.current = 0;
  }, []);

  /* ─── Auto-connect on mount ──────────────────────────── */

  useEffect(() => {
    if (autoConnect) {
      connect();
    }

    return () => {
      disconnect();
    };
  }, [autoConnect, connect, disconnect]);

  return {
    terminalRef,
    status,
    sessionId,
    sessionInfo,
    connect,
    disconnect,
    onData,
    onResize,
  };
}
