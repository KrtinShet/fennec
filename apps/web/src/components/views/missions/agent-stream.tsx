"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { api } from "@/lib/api";
import type { ParsedMessage } from "@/lib/types";
import { Badge, Card, CollapsibleBlock, StatusDot } from "@/components/ui";

/* ─── Types ───────────────────────────────────────────── */

interface AgentStreamProps {
  taskId: string;
  sessionId?: string;
  className?: string;
}

type ConnectionState = "connecting" | "connected" | "disconnected" | "error";

/* ─── AgentStream ─────────────────────────────────────── */

export function AgentStream({ taskId, sessionId, className = "" }: AgentStreamProps) {
  const [messages, setMessages] = useState<ParsedMessage[]>([]);
  const [connectionState, setConnectionState] = useState<ConnectionState>("disconnected");
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  const scrollToBottom = useCallback(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  useEffect(() => {
    if (!sessionId) {
      setConnectionState("disconnected");
      return;
    }

    const url = api.tasks.executionStreamUrl(taskId);
    setConnectionState("connecting");
    setError(null);

    const es = new EventSource(url);
    eventSourceRef.current = es;

    es.onopen = () => {
      setConnectionState("connected");
    };

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data as string) as Record<string, unknown>;
        const type = String(data["type"] ?? "unknown");

        // Skip rate_limit and result events to avoid duplication
        if (type === "rate_limit_event" || type === "result") return;

        const parsed: ParsedMessage = {
          type: (type === "assistant" || type === "tool_use" || type === "tool_result" || type === "system")
            ? type
            : "unknown",
          content: String(data["content"] ?? ""),
          toolName: data["toolName"] as string | undefined,
          toolInput: data["toolInput"] as Record<string, unknown> | undefined,
          filePath: data["filePath"] as string | undefined,
          command: data["command"] as string | undefined,
        };

        setMessages((prev) => [...prev, parsed]);
      } catch {
        // Ignore unparseable messages
      }
    };

    es.addEventListener("stage", (event) => {
      const stage = (event as MessageEvent).data as string;
      setMessages((prev) => [
        ...prev,
        { type: "system", content: `Stage: ${stage}` },
      ]);
    });

    es.addEventListener("error", (event) => {
      const msg = (event as MessageEvent).data;
      if (typeof msg === "string") {
        setError(msg);
      }
    });

    es.addEventListener("done", () => {
      setConnectionState("disconnected");
      es.close();
    });

    es.onerror = () => {
      // EventSource auto-reconnects; mark as error only if readyState is CLOSED
      if (es.readyState === EventSource.CLOSED) {
        setConnectionState("error");
      }
    };

    return () => {
      es.close();
      eventSourceRef.current = null;
    };
  }, [taskId, sessionId]);

  if (!sessionId) {
    return (
      <Card className={`px-4 py-8 text-center ${className}`}>
        <p className="text-sm text-cream-500/60">No active agent session</p>
      </Card>
    );
  }

  return (
    <div className={`flex flex-col ${className}`}>
      {/* Connection status bar */}
      <div className="flex items-center gap-2 px-1 py-1.5">
        <StatusDot
          status={connectionState === "connected" ? "active" : connectionState === "error" ? "errored" : "pending"}
          pulse={connectionState === "connected"}
        />
        <span className="text-[11px] font-medium text-cream-400">
          {connectionState === "connected" && "Agent active"}
          {connectionState === "connecting" && "Connecting..."}
          {connectionState === "disconnected" && "Disconnected"}
          {connectionState === "error" && "Connection lost"}
        </span>
        <span className="ml-auto font-mono text-[10px] text-cream-500/40">
          {messages.length} events
        </span>
      </div>

      {/* Error banner */}
      {error && (
        <div className="mb-2 rounded-lg border border-fennec-red-700/30 bg-fennec-red-900/20 px-3 py-2">
          <p className="text-xs text-fennec-red-300">{error}</p>
        </div>
      )}

      {/* Stream output */}
      <Card className="flex-1 px-0 py-0">
        <div
          ref={scrollRef}
          className="max-h-[500px] overflow-y-auto p-3 space-y-1 font-mono text-[12px]"
        >
          {messages.length === 0 && (
            <p className="py-8 text-center text-sm text-cream-500/40">
              Waiting for agent output...
            </p>
          )}
          {messages.map((msg, i) => (
            <StreamMessageRow key={i} message={msg} />
          ))}
        </div>
      </Card>
    </div>
  );
}

/* ─── Message row renderer ────────────────────────────── */

function StreamMessageRow({ message }: { message: ParsedMessage }) {
  switch (message.type) {
    case "assistant":
      return (
        <p className="py-0.5 font-sans text-sm text-cream-300 whitespace-pre-wrap leading-relaxed">
          {message.content}
        </p>
      );

    case "tool_use":
      return (
        <div className="flex items-start gap-2 py-1">
          <Badge variant="teal" size="sm">{message.toolName ?? "tool"}</Badge>
          {message.filePath && (
            <span className="text-xs text-cream-400 truncate">{message.filePath}</span>
          )}
          {message.command && (
            <span className="text-xs text-cream-400 truncate">{message.command}</span>
          )}
          {!message.filePath && !message.command && message.content && (
            <span className="text-xs text-cream-500 truncate">{message.content.slice(0, 120)}</span>
          )}
        </div>
      );

    case "tool_result":
      return (
        <CollapsibleBlock
          title={`Result (${message.content.length} chars)`}
          className="ml-4"
        >
          <pre className="max-h-32 overflow-auto whitespace-pre-wrap text-[11px] text-cream-500/60">
            {message.content.slice(0, 2000)}
          </pre>
        </CollapsibleBlock>
      );

    case "system":
      return (
        <p className="py-0.5 text-xs text-cream-500/60 italic font-sans">{message.content}</p>
      );

    default:
      return null;
  }
}
