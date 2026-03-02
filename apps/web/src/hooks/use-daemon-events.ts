"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { DaemonEvent } from "@/lib/types";
import { getStoredToken } from "@/lib/api";

const MAX_RETRIES = 10;
const BASE_DELAY = 1_000;
const MAX_DELAY = 30_000;

export function useDaemonEvents(onEvent?: (event: DaemonEvent) => void) {
  const [connected, setConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const onEventRef = useRef(onEvent);
  const retriesRef = useRef(0);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mountedRef = useRef(true);
  onEventRef.current = onEvent;

  const connect = useCallback(() => {
    if (!mountedRef.current) return;
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    const daemonUrl = process.env.NEXT_PUBLIC_DAEMON_URL ?? "http://localhost:4567";
    let wsUrl = daemonUrl.replace(/^http/, "ws") + "/ws/events";

    // Attach JWT token for org-scoped event filtering
    const token = getStoredToken();
    if (token) {
      wsUrl += `?token=${encodeURIComponent(token)}`;
    }

    const ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      setConnected(true);
      retriesRef.current = 0;
    };

    ws.onclose = () => {
      setConnected(false);
      wsRef.current = null;

      if (mountedRef.current && retriesRef.current < MAX_RETRIES) {
        const delay = Math.min(BASE_DELAY * Math.pow(2, retriesRef.current), MAX_DELAY);
        retriesRef.current++;
        reconnectTimerRef.current = setTimeout(connect, delay);
      }
    };

    ws.onerror = () => ws.close();

    ws.onmessage = (msg) => {
      try {
        const event = JSON.parse(msg.data as string) as DaemonEvent;
        onEventRef.current?.(event);
      } catch {
        // Ignore malformed messages
      }
    };

    wsRef.current = ws;
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    connect();
    return () => {
      mountedRef.current = false;
      clearTimeout(reconnectTimerRef.current);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [connect]);

  return { connected };
}
