"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { DecompositionPlan, DecompositionStage, ParsedMessage } from "@/lib/types";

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
  const [error, setError] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const abortRef = useRef<AbortController | null>(null);
  const accumulatingRef = useRef(false);
  const startTimeRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const connect = useCallback((pid: string, plId: string) => {
    abortRef.current?.abort();

    const controller = new AbortController();
    abortRef.current = controller;

    setMessages([]);
    setStage(null);
    setPlan(null);
    setIsDone(false);
    setError(null);
    setIsConnected(false);
    setElapsed(0);
    accumulatingRef.current = false;

    startTimeRef.current = Date.now();
    timerRef.current = setInterval(() => {
      if (startTimeRef.current) {
        setElapsed(Math.floor((Date.now() - startTimeRef.current) / 1000));
      }
    }, 1000);

    const url = api.decompose.streamUrl(pid, plId);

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
              currentData += (currentData ? "\n" : "") + line.slice(5).trim();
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
        if (timerRef.current) clearInterval(timerRef.current);
      }
    })();

    function processSSE(event: string, data: string) {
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
            if (timerRef.current) clearInterval(timerRef.current);
            break;
          }

          case "error": {
            const errMsg =
              typeof parsed["error"] === "string"
                ? parsed["error"]
                : "Decomposition failed";
            setError(errMsg);
            setIsDone(true);
            setStage("failed");
            if (timerRef.current) clearInterval(timerRef.current);
            break;
          }
        }
      } catch {
        // skip malformed SSE data
      }
    }
  }, []);

  useEffect(() => {
    if (!projectId || !planId) {
      abortRef.current?.abort();
      abortRef.current = null;
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    connect(projectId, planId);

    return () => {
      abortRef.current?.abort();
      abortRef.current = null;
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [projectId, planId, connect]);

  return { messages, stage, plan, isDone, error, isConnected, elapsed };
}
