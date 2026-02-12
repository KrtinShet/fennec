"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
} from "react";
import { WebSocketClient, ConnectionStatus } from "@/lib/websocket";

type Callback = (data: unknown) => void;

interface WebSocketContextValue {
  status: ConnectionStatus;
  subscribe: (cb: Callback) => void;
  unsubscribe: (cb: Callback) => void;
}

const WebSocketContext = createContext<WebSocketContextValue | null>(null);

export function WebSocketProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<ConnectionStatus>("disconnected");
  const subscribersRef = useRef<Set<Callback>>(new Set());
  const clientRef = useRef<WebSocketClient | null>(null);

  useEffect(() => {
    const client = new WebSocketClient({
      onStatusChange: setStatus,
      onMessage: (data) => {
        subscribersRef.current.forEach((cb) => cb(data));
      },
    });
    clientRef.current = client;
    client.connect();

    return () => {
      client.destroy();
      clientRef.current = null;
    };
  }, []);

  const subscribe = useCallback((cb: Callback) => {
    subscribersRef.current.add(cb);
  }, []);

  const unsubscribe = useCallback((cb: Callback) => {
    subscribersRef.current.delete(cb);
  }, []);

  return (
    <WebSocketContext.Provider value={{ status, subscribe, unsubscribe }}>
      {children}
    </WebSocketContext.Provider>
  );
}

export function useWebSocket() {
  const ctx = useContext(WebSocketContext);
  if (!ctx)
    throw new Error("useWebSocket must be used within WebSocketProvider");
  return ctx;
}
