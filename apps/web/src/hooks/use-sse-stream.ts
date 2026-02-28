"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface UseSSEStreamOptions {
  onEvent: (event: string, data: string) => void;
}

export interface UseSSEStreamReturn {
  isConnected: boolean;
  error: string | null;
}

/**
 * Shared SSE stream hook. Handles:
 * - AbortController management (abort on reconnect + cleanup)
 * - Raw fetch with Accept: text/event-stream
 * - ReadableStream reader loop with TextDecoder
 * - Line buffering (split on \n, keep incomplete last line)
 * - SSE event parsing: event: line, data: line (multi-line), empty line dispatches
 * - isConnected state and error handling
 *
 * Pass `null` as url to disconnect.
 */
export function useSSEStream(
  url: string | null,
  options: UseSSEStreamOptions,
): UseSSEStreamReturn {
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const onEventRef = useRef(options.onEvent);
  onEventRef.current = options.onEvent;

  const connect = useCallback((streamUrl: string) => {
    abortRef.current?.abort();

    const controller = new AbortController();
    abortRef.current = controller;

    setError(null);
    setIsConnected(false);

    void (async () => {
      try {
        const response = await fetch(streamUrl, {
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
              onEventRef.current(currentEvent, currentData);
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
  }, []);

  useEffect(() => {
    if (!url) {
      abortRef.current?.abort();
      abortRef.current = null;
      return;
    }

    connect(url);

    return () => {
      abortRef.current?.abort();
      abortRef.current = null;
    };
  }, [url, connect]);

  return { isConnected, error };
}

/**
 * Parse a raw SSE data string into lines, handling multi-line data accumulation.
 * Dispatches complete events via the callback.
 * Used by hooks that manage their own fetch lifecycle (e.g. useChatStream).
 */
export function parseSSELines(
  lines: string[],
  onEvent: (event: string, data: string) => void,
): void {
  let currentEvent = "";
  let currentData = "";

  for (const line of lines) {
    if (line.startsWith("event:")) {
      currentEvent = line.slice(6).trim();
    } else if (line.startsWith("data:")) {
      currentData += (currentData ? "\n" : "") + line.slice(5).trim();
    } else if (line === "" && currentData) {
      onEvent(currentEvent, currentData);
      currentEvent = "";
      currentData = "";
    }
  }
}
