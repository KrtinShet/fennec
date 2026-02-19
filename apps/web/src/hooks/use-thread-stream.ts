"use client";

import { useState, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/api/query-keys";
import { useWebSocket } from "@/contexts/websocket-context";
import type { RealtimeConnection, ConnectionStatus } from "@/lib/websocket";
import type { Message } from "@/types/chat";
import type {
  AgentOutputEvent,
  StatusChangeEvent,
  TurnCompleteEvent,
} from "@fennec/realtime";

// ─── Types ───────────────────────────────────────────────────

export interface StreamingMessage {
  id: string;
  content: string;
  messageType: "assistant" | "tool_use" | "tool_result";
  sessionId?: string;
  parentToolUseId?: string | null;
  timestamp: string;
}

export type ThreadStatus =
  | "idle"
  | "booting"
  | "working"
  | "awaiting_input"
  | "error";

export interface UseThreadStreamResult {
  /** Current thread agent status. */
  threadStatus: ThreadStatus;
  /** WebSocket connection status. */
  connectionStatus: ConnectionStatus;
  /** Whether the agent is actively streaming output. */
  isStreaming: boolean;
  /** Connection error state. */
  hasError: boolean;
}

// ─── Hook ────────────────────────────────────────────────────

let streamIdCounter = 0;

/**
 * Subscribes to WebSocket events for a thread and writes streaming messages
 * directly into the React Query cache under a dedicated streaming key.
 * On turn_complete, clears streaming messages and invalidates the persisted
 * messages query so React Query refetches from the server.
 */
export function useThreadStream(
  threadId: string | undefined,
  enabled = true,
): UseThreadStreamResult {
  const { createThreadConnection } = useWebSocket();
  const queryClient = useQueryClient();

  const [threadStatus, setThreadStatus] = useState<ThreadStatus>("idle");
  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>("disconnected");
  const [isStreaming, setIsStreaming] = useState(false);

  const connRef = useRef<RealtimeConnection | null>(null);

  useEffect(() => {
    if (!threadId || !enabled) {
      setConnectionStatus("disconnected");
      setThreadStatus("idle");
      setIsStreaming(false);
      // Clear any lingering streaming messages from cache
      queryClient.setQueryData(
        queryKeys.messages.streaming(threadId ?? ""),
        [],
      );
      return;
    }

    const conn = createThreadConnection(threadId);
    connRef.current = conn;

    const unsubStatus = conn.onStatusChange(setConnectionStatus);

    const unsubOutput = conn.subscribe<AgentOutputEvent>(
      "agent_output",
      (event) => {
        const msg: StreamingMessage = {
          id: `stream_${++streamIdCounter}`,
          content: event.content,
          messageType: event.messageType,
          sessionId: event.sessionId,
          parentToolUseId: event.parentToolUseId,
          timestamp: event.timestamp,
        };

        // Write directly into React Query cache
        queryClient.setQueryData<StreamingMessage[]>(
          queryKeys.messages.streaming(threadId),
          (prev) => [...(prev ?? []), msg],
        );

        setIsStreaming(true);
        setThreadStatus("working");
      },
    );

    const unsubStatusChange = conn.subscribe<StatusChangeEvent>(
      "status_change",
      (event) => {
        const status = event.toStatus;
        if (status === "booting" || status === "provisioning") {
          setThreadStatus("booting");
        } else if (
          status === "working" ||
          status === "running" ||
          status === "thinking"
        ) {
          setThreadStatus("working");
        } else if (status === "awaiting_input" || status === "idle") {
          setThreadStatus("awaiting_input");
        } else if (status === "error" || status === "failed") {
          setThreadStatus("error");
        } else {
          setThreadStatus("idle");
        }

        // Invalidate thread detail for status changes
        queryClient.invalidateQueries({
          queryKey: queryKeys.threads.detail(threadId),
        });
      },
    );

    const unsubTurnComplete = conn.subscribe<TurnCompleteEvent>(
      "turn_complete",
      () => {
        // Clear streaming messages from cache
        queryClient.setQueryData(queryKeys.messages.streaming(threadId), []);
        setIsStreaming(false);
        setThreadStatus("awaiting_input");

        // Invalidate persisted messages so React Query refetches
        queryClient.invalidateQueries({
          queryKey: queryKeys.messages.list(threadId),
        });
      },
    );

    return () => {
      unsubStatus();
      unsubOutput();
      unsubStatusChange();
      unsubTurnComplete();
      conn.close();
      connRef.current = null;
    };
  }, [threadId, enabled, createThreadConnection, queryClient]);

  return {
    threadStatus,
    connectionStatus,
    isStreaming,
    hasError: connectionStatus === "error",
  };
}
