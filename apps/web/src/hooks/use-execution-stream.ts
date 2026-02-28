"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { ExecutionStage, ParsedMessage } from "@/lib/types";
import { useSSEStream } from "./use-sse-stream";

interface SSEAgentOutput {
  type: "assistant" | "tool_use" | "tool_result" | "system" | "text_delta" | "result" | "unknown";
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
  const [domainError, setDomainError] = useState<string | null>(null);
  const accumulatingRef = useRef(false);

  const url = useMemo(() => (taskId ? api.tasks.executionStreamUrl(taskId) : null), [taskId]);

  const onEvent = useCallback((event: string, data: string) => {
    try {
      const parsed = JSON.parse(data) as Record<string, unknown>;

      switch (event) {
        case "agent_output": {
          const msg = parsed as unknown as SSEAgentOutput;
          const msgType = msg.type ?? "unknown";

          if (msgType === "result") break;

          if (msgType === "text_delta") {
            const delta = msg.content ?? "";
            if (!delta) break;
            setMessages((prev) => {
              if (accumulatingRef.current && prev.length > 0) {
                const last = prev[prev.length - 1]!;
                if (last.type === "assistant") {
                  const updated = [...prev];
                  updated[updated.length - 1] = { ...last, content: last.content + delta };
                  return updated;
                }
              }
              accumulatingRef.current = true;
              return [...prev, { type: "assistant", content: delta }];
            });
            break;
          }

          if (msgType === "assistant" && accumulatingRef.current) {
            accumulatingRef.current = false;
            break;
          }

          accumulatingRef.current = false;

          if (msgType === "tool_use" || msgType === "tool_result" || msgType === "assistant" || msgType === "system") {
            setMessages((prev) => [
              ...prev,
              {
                type: msgType,
                content: msg.content ?? "",
                toolName: msg.toolName,
                toolInput: msg.toolInput,
                filePath: msg.filePath,
                command: msg.command,
              },
            ]);
          }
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
          setDomainError(errMsg);
          setIsDone(true);
          setStage("failed");
          break;
        }
      }
    } catch {
      // skip malformed SSE data
    }
  }, []);

  const { isConnected, error: streamError } = useSSEStream(url, { onEvent });

  return {
    messages,
    stage,
    isDone,
    error: domainError ?? streamError,
    isConnected,
  };
}
