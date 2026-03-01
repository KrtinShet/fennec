"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { DecompositionPlan, DecompositionStage, ParsedMessage } from "@/lib/types";
import { useSSEStream } from "./use-sse-stream";

interface SSEAgentOutput {
  type: "assistant" | "tool_use" | "tool_result" | "system" | "text_delta" | "result" | "unknown";
  content?: string;
  toolName?: string;
  toolInput?: Record<string, unknown>;
  filePath?: string;
  command?: string;
}

export interface UseDecompositionStreamReturn {
  messages: ParsedMessage[];
  stage: DecompositionStage | null;
  plan: DecompositionPlan | null;
  isDone: boolean;
  error: string | null;
  isConnected: boolean;
  elapsed: number;
}

export function useDecompositionStream(
  projectId: string | null,
  planId: string | null,
): UseDecompositionStreamReturn {
  const [messages, setMessages] = useState<ParsedMessage[]>([]);
  const [stage, setStage] = useState<DecompositionStage | null>(null);
  const [plan, setPlan] = useState<DecompositionPlan | null>(null);
  const [isDone, setIsDone] = useState(false);
  const [domainError, setDomainError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const accumulatingRef = useRef(false);
  const startTimeRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Track stream completion so we stop reconnecting after done/error
  const [streamComplete, setStreamComplete] = useState(false);

  const baseUrl = useMemo(
    () => (projectId && planId ? api.decompose.streamUrl(projectId, planId) : null),
    [projectId, planId],
  );

  // Null out URL when stream is complete to prevent useSSEStream from reconnecting
  const url = streamComplete ? null : baseUrl;

  // Manage the elapsed-time timer based on baseUrl changes
  useEffect(() => {
    if (baseUrl) {
      // Reset state for a new stream
      setMessages([]);
      setStage(null);
      setPlan(null);
      setIsDone(false);
      setDomainError(null);
      setElapsed(0);
      setStreamComplete(false);
      accumulatingRef.current = false;

      startTimeRef.current = Date.now();
      timerRef.current = setInterval(() => {
        if (startTimeRef.current) {
          setElapsed(Math.floor((Date.now() - startTimeRef.current) / 1000));
        }
      }, 1000);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [baseUrl]);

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
          const s = parsed["stage"] as DecompositionStage | undefined;
          if (s) setStage(s);
          break;
        }

        case "done": {
          const donePlan = parsed["plan"] as DecompositionPlan | undefined;
          if (donePlan) setPlan(donePlan);
          setIsDone(true);
          setStage("completed");
          setStreamComplete(true);
          if (timerRef.current) clearInterval(timerRef.current);
          break;
        }

        case "error": {
          const errMsg =
            typeof parsed["error"] === "string"
              ? parsed["error"]
              : "Decomposition failed";
          setDomainError(errMsg);
          setIsDone(true);
          setStage("failed");
          setStreamComplete(true);
          if (timerRef.current) clearInterval(timerRef.current);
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
    plan,
    isDone,
    error: domainError ?? streamError,
    isConnected,
    elapsed,
  };
}
