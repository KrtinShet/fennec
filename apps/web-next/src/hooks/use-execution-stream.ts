"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { ExecutionStage, ParsedMessage } from "@/lib/types";

interface SSEAgentOutput {
  type: "assistant" | "tool_use" | "tool_result" | "system";
  content?: string;
  toolName?: string;
  toolInput?: Record<string, unknown>;
  filePath?: string;
  command?: string;
}

export interface UseExecutionStreamReturn {
  messages: ParsedMessage[];
  stage: ExecutionStage | null;
  isDone: boolean;
  error: string | null;
  isConnected: boolean;
}

export function useExecutionStream(taskId: string | null): UseExecutionStreamReturn {
  const [messages, setMessages] = useState<ParsedMessage[]>([]);
  const [stage, setStage] = useState<ExecutionStage | null>(null);
  const [isDone, setIsDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const taskIdRef = useRef(taskId);
  taskIdRef.current = taskId;

  const connect = useCallback((id: string) => {
    abortRef.current?.abort();

    const controller = new AbortController();
    abortRef.current = controller;

    setMessages([]);
    setStage(null);
    setIsDone(false);
    setError(null);
    setIsConnected(false);

    const url = api.tasks.executionStreamUrl(id);

    void (async () => {
      try {
        const response = await fetch(url, {
          signal: controller.signal,
          headers: { Accept: "text/event-stream" },
        });

        if (!response.ok) {
          const text = await response.text().catch(() => "");
          setError(`Stream error: ${response.status} ${text}`);
          return;
        }

        setIsConnected(true);

        const reader = response.body?.getReader();
        if (!reader) {
          setError("No readable stream");
          return;
        }

        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          let currentEvent = "";
          let currentData = "";

          for (const line of lines) {
            if (line.startsWith("event:")) {
              currentEvent = line.slice(6).trim();
            } else if (line.startsWith("data:")) {
              currentData = line.slice(5).trim();
            } else if (line === "" && currentData) {
              processSSE(currentEvent, currentData);
              currentEvent = "";
              currentData = "";
            }
          }
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Stream failed");
      } finally {
        setIsConnected(false);
      }
    })();

    function processSSE(event: string, data: string) {
      try {
        const parsed = JSON.parse(data) as Record<string, unknown>;

        switch (event) {
          case "agent_output": {
            const msg = parsed as unknown as SSEAgentOutput;
            setMessages((prev) => [
              ...prev,
              {
                type: msg.type ?? "unknown",
                content: msg.content ?? "",
                toolName: msg.toolName,
                toolInput: msg.toolInput,
                filePath: msg.filePath,
                command: msg.command,
              },
            ]);
            break;
          }

          case "stage": {
            const s = parsed["stage"] as ExecutionStage | undefined;
            if (s) setStage(s);
            break;
          }

          case "done": {
            setIsDone(true);
            setStage("completed");
            break;
          }

          case "error": {
            const errMsg =
              typeof parsed["error"] === "string"
                ? parsed["error"]
                : "Execution failed";
            setError(errMsg);
            setIsDone(true);
            setStage("failed");
            break;
          }
        }
      } catch {
        // skip malformed SSE data
      }
    }
  }, []);

  useEffect(() => {
    if (!taskId) {
      abortRef.current?.abort();
      abortRef.current = null;
      return;
    }

    connect(taskId);

    return () => {
      abortRef.current?.abort();
      abortRef.current = null;
    };
  }, [taskId, connect]);

  return { messages, stage, isDone, error, isConnected };
}
