"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface UseSSEStreamOptions {
  onEvent: (event: string, data: string) => void;
}

export interface UseSSEStreamReturn {
  isConnected: boolean;
  reconnecting: boolean;
  error: string | null;
}

const INITIAL_RETRY_DELAY = 1000;
const MAX_RETRY_DELAY = 30000;
const MAX_RETRIES = 10;

/**
 * Shared SSE stream hook. Handles:
 * - AbortController management (abort on reconnect + cleanup)
 * - Raw fetch with Accept: text/event-stream
 * - ReadableStream reader loop with TextDecoder
 * - Line buffering (split on \n, keep incomplete last line)
 * - SSE event parsing: event: line, data: line (multi-line), empty line dispatches
 * - isConnected state and error handling
 * - Exponential backoff reconnection (1s initial, 2x each retry, max 30s, 10 max retries)
 *
 * Pass `null` as url to disconnect.
 */
export function useSSEStream(
  url: string | null,
  options: UseSSEStreamOptions,
): UseSSEStreamReturn {
  const [isConnected, setIsConnected] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const onEventRef = useRef(options.onEvent);
  onEventRef.current = options.onEvent;
  const retryCountRef = useRef(0);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const urlRef = useRef(url);
  urlRef.current = url;

  const clearRetryTimer = useCallback(() => {
    if (retryTimerRef.current !== null) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  const connect = useCallback((streamUrl: string) => {
    abortRef.current?.abort();

    const controller = new AbortController();
    abortRef.current = controller;

    setError(null);

    void (async () => {
      try {
        const response = await fetch(streamUrl, {
          signal: controller.signal,
          headers: { Accept: "text/event-stream" },
        });

        if (!response.ok) {
          const text = await response.text().catch(() => "");
          setError(`Stream error: ${response.status} ${text}`);
          scheduleReconnect(streamUrl);
          return;
        }

        setIsConnected(true);
        setReconnecting(false);
        retryCountRef.current = 0;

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

        // Stream ended cleanly — attempt reconnect if URL is still active
        setIsConnected(false);
        if (urlRef.current === streamUrl) {
          scheduleReconnect(streamUrl);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        const message = err instanceof Error ? err.message : "Stream failed";
        setError(message);
        setIsConnected(false);
        if (urlRef.current === streamUrl) {
          scheduleReconnect(streamUrl);
        }
      }
    })();

    function scheduleReconnect(retryUrl: string) {
      if (retryCountRef.current >= MAX_RETRIES) {
        setReconnecting(false);
        setError("Connection lost. Maximum reconnect attempts reached.");
        return;
      }

      const delay = Math.min(
        INITIAL_RETRY_DELAY * Math.pow(2, retryCountRef.current),
        MAX_RETRY_DELAY,
      );
      retryCountRef.current += 1;
      setReconnecting(true);

      retryTimerRef.current = setTimeout(() => {
        retryTimerRef.current = null;
        if (urlRef.current === retryUrl) {
          connect(retryUrl);
        }
      }, delay);
    }
  }, []);

  useEffect(() => {
    if (!url) {
      abortRef.current?.abort();
      abortRef.current = null;
      clearRetryTimer();
      setReconnecting(false);
      retryCountRef.current = 0;
      return;
    }

    retryCountRef.current = 0;
    setReconnecting(false);
    connect(url);

    return () => {
      abortRef.current?.abort();
      abortRef.current = null;
      clearRetryTimer();
      setReconnecting(false);
      retryCountRef.current = 0;
    };
  }, [url, connect, clearRetryTimer]);

  return { isConnected, reconnecting, error };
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
