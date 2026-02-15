"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useWebSocket } from "@/contexts/websocket-context";
import type { RealtimeConnection, ConnectionStatus } from "@/lib/websocket";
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
  /** In-flight streaming messages (cleared on turn_complete). */
  streamingMessages: StreamingMessage[];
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

export function useThreadStream(
  threadId: string | undefined,
  enabled = true,
): UseThreadStreamResult {
  const { createThreadConnection } = useWebSocket();
  const queryClient = useQueryClient();

  const [streamingMessages, setStreamingMessages] = useState<
    StreamingMessage[]
  >([]);
  const [threadStatus, setThreadStatus] = useState<ThreadStatus>("idle");
  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>("disconnected");

  const connRef = useRef<RealtimeConnection | null>(null);

  // Debounce timer for query invalidation
  const invalidateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const debouncedInvalidateMessages = useCallback(
    (tid: string) => {
      if (invalidateTimerRef.current) {
        clearTimeout(invalidateTimerRef.current);
      }
      invalidateTimerRef.current = setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: ["messages", tid] });
        invalidateTimerRef.current = null;
      }, 100);
    },
    [queryClient],
  );

  useEffect(() => {
    if (!threadId || !enabled) {
      setConnectionStatus("disconnected");
      setStreamingMessages([]);
      setThreadStatus("idle");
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
        setStreamingMessages((prev) => [...prev, msg]);
        setThreadStatus("working");

        // Debounced invalidation so React Query picks up persisted messages
        debouncedInvalidateMessages(threadId);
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
        queryClient.invalidateQueries({ queryKey: ["thread", threadId] });
      },
    );

    const unsubTurnComplete = conn.subscribe<TurnCompleteEvent>(
      "turn_complete",
      () => {
        // Clear streaming state — React Query refetch handles permanent cache
        setStreamingMessages([]);
        setThreadStatus("awaiting_input");

        // Final invalidation for messages
        queryClient.invalidateQueries({ queryKey: ["messages", threadId] });
      },
    );

    return () => {
      unsubStatus();
      unsubOutput();
      unsubStatusChange();
      unsubTurnComplete();
      conn.close();
      connRef.current = null;
      if (invalidateTimerRef.current) {
        clearTimeout(invalidateTimerRef.current);
      }
    };
  }, [
    threadId,
    enabled,
    createThreadConnection,
    queryClient,
    debouncedInvalidateMessages,
  ]);

  return {
    streamingMessages,
    threadStatus,
    connectionStatus,
    isStreaming: streamingMessages.length > 0,
    hasError: connectionStatus === "error",
  };
}
