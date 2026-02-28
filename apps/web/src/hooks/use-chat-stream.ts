"use client";

import { useCallback, useRef, useState } from "react";
import { api } from "@/lib/api";

export interface StreamingMessage {
  id: string;
  role: "assistant" | "tool_use" | "tool_result";
  content: string;
  toolName: string | null;
  toolCallId: string | null;
  threadId: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

interface SSEEvent {
  type: "text_delta" | "tool_use_start" | "tool_result" | "status" | "done" | "error"
    | "execution_start" | "execution_progress" | "execution_complete";
  content?: string;
  toolName?: string;
  toolCallId?: string;
  toolInput?: Record<string, unknown>;
  state?: string;
  sessionId?: string;
  message?: string;
  taskId?: string;
  taskTitle?: string;
  elapsed?: number;
  summary?: string;
}

export interface ExecutionInfo {
  taskId: string;
  taskTitle?: string;
  state: "running" | "completed" | "error";
  elapsed: number;
  summary?: string;
}

export interface UseChatStreamReturn {
  isStreaming: boolean;
  streamingMessages: StreamingMessage[];
  executionInfo: ExecutionInfo | null;
  error: string | null;
  startStream: (threadId: string) => void;
  stopStream: () => void;
}

let nextId = 0;
function tempId(): string {
  return `streaming-${++nextId}`;
}

export function useChatStream(): UseChatStreamReturn {
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingMessages, setStreamingMessages] = useState<StreamingMessage[]>([]);
  const [executionInfo, setExecutionInfo] = useState<ExecutionInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const currentAssistantRef = useRef<string | null>(null);
  const lastToolNameRef = useRef<string | null>(null);

  const stopStream = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
    setExecutionInfo(null);
    currentAssistantRef.current = null;
  }, []);

  const startStream = useCallback((threadId: string) => {
    // Abort previous if any
    abortRef.current?.abort();
    setStreamingMessages([]);
    setError(null);
    setIsStreaming(true);
    currentAssistantRef.current = null;
    lastToolNameRef.current = null;

    const controller = new AbortController();
    abortRef.current = controller;

    const url = api.chat.streamUrl(threadId);

    void (async () => {
      try {
        const response = await fetch(url, {
          signal: controller.signal,
          headers: { "Accept": "text/event-stream" },
        });

        if (!response.ok) {
          const text = await response.text().catch(() => "");
          setError(`Stream error: ${response.status} ${text}`);
          setIsStreaming(false);
          return;
        }

        const reader = response.body?.getReader();
        if (!reader) {
          setError("No readable stream");
          setIsStreaming(false);
          return;
        }

        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });

          // Parse SSE lines
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          let currentData = "";

          for (const line of lines) {
            if (line.startsWith("event:")) {
              // Event type is embedded in the JSON data payload
            } else if (line.startsWith("data:")) {
              currentData += (currentData ? "\n" : "") + line.slice(5).trim();
            } else if (line === "" && currentData) {
              try {
                const parsed = JSON.parse(currentData) as SSEEvent;
                processEvent(parsed, threadId);
              } catch {
                // skip malformed
              }
              currentData = "";
            }
          }
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          // Expected on cancel
        } else {
          setError(err instanceof Error ? err.message : "Stream failed");
        }
      } finally {
        setIsStreaming(false);
        currentAssistantRef.current = null;
      }
    })();

    function processEvent(event: SSEEvent, tId: string) {
      switch (event.type) {
        case "text_delta": {
          const content = event.content ?? "";
          setStreamingMessages((prev) => {
            // Find or create the current assistant message
            const existingIdx = prev.findIndex(
              (m) => m.id === currentAssistantRef.current,
            );
            if (existingIdx >= 0) {
              // Append to existing
              const updated = [...prev];
              const existing = updated[existingIdx]!;
              updated[existingIdx] = { ...existing, content: existing.content + content };
              return updated;
            }
            // Create new assistant message
            const id = tempId();
            currentAssistantRef.current = id;
            return [
              ...prev,
              {
                id,
                role: "assistant" as const,
                content,
                toolName: null,
                toolCallId: null,
                threadId: tId,
                metadata: {},
                createdAt: new Date().toISOString(),
              },
            ];
          });
          break;
        }

        case "tool_use_start": {
          // New tool call — stop building assistant message
          currentAssistantRef.current = null;
          lastToolNameRef.current = event.toolName ?? null;
          const id = tempId();
          setStreamingMessages((prev) => [
            ...prev,
            {
              id,
              role: "tool_use" as const,
              content: event.toolInput ? JSON.stringify({ input: event.toolInput }) : "",
              toolName: event.toolName ?? null,
              toolCallId: event.toolCallId ?? null,
              threadId: tId,
              metadata: {},
              createdAt: new Date().toISOString(),
            },
          ]);
          break;
        }

        case "tool_result": {
          const id = tempId();
          setStreamingMessages((prev) => [
            ...prev,
            {
              id,
              role: "tool_result" as const,
              content: event.content ?? "",
              toolName: lastToolNameRef.current,
              toolCallId: event.toolCallId ?? null,
              threadId: tId,
              metadata: {},
              createdAt: new Date().toISOString(),
            },
          ]);
          lastToolNameRef.current = null;
          break;
        }

        case "done": {
          setIsStreaming(false);
          currentAssistantRef.current = null;
          break;
        }

        case "error": {
          setError(event.message ?? "Unknown error from agent");
          setIsStreaming(false);
          currentAssistantRef.current = null;
          break;
        }

        case "status":
          // No UI action needed for status updates
          break;

        case "execution_start": {
          setExecutionInfo({
            taskId: event.taskId ?? "",
            taskTitle: event.taskTitle,
            state: "running",
            elapsed: 0,
          });
          break;
        }

        case "execution_progress": {
          setExecutionInfo((prev) => prev ? {
            ...prev,
            elapsed: event.elapsed ?? prev.elapsed,
            state: "running",
          } : null);
          break;
        }

        case "execution_complete": {
          setExecutionInfo((prev) => prev ? {
            ...prev,
            state: "completed",
            summary: event.summary,
          } : null);
          break;
        }
      }
    }
  }, []);

  return { isStreaming, streamingMessages, executionInfo, error, startStream, stopStream };
}
