"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useChatMessages } from "@/hooks/use-queries";
import type { ChatMessage } from "@/lib/types";
import { Skeleton } from "@/components/ui/skeleton";
import { ChatMessageBubble } from "./chat-message-bubble";
import { ToolGroup } from "./tools/tool-group";
import { ExecutionStartCard, ExecutionCompleteCard } from "./execution-card";

type GroupedItem =
  | { type: "message"; message: ChatMessage }
  | { type: "tool_group"; messages: ChatMessage[] }
  | { type: "execution_start"; message: ChatMessage }
  | { type: "execution_complete"; message: ChatMessage };

function groupMessages(messages: ChatMessage[]): GroupedItem[] {
  const result: GroupedItem[] = [];
  let toolBuffer: ChatMessage[] = [];

  function flushToolBuffer() {
    if (toolBuffer.length > 0) {
      result.push({ type: "tool_group", messages: [...toolBuffer] });
      toolBuffer = [];
    }
  }

  for (const msg of messages) {
    // Detect execution system messages
    if (msg.role === "system") {
      flushToolBuffer();
      const meta = msg.metadata as Record<string, unknown> | undefined;
      if (meta?.["taskId"] && msg.content.includes("spawned")) {
        result.push({ type: "execution_start", message: msg });
        continue;
      }
      result.push({ type: "message", message: msg });
      continue;
    }

    if (msg.role === "tool_use" || msg.role === "tool_result") {
      toolBuffer.push(msg);
    } else {
      flushToolBuffer();
      result.push({ type: "message", message: msg });
    }
  }
  flushToolBuffer();

  return result;
}

interface MessageAreaProps {
  threadId: string | null;
  messages?: ChatMessage[];
  isExecution?: boolean;
}

export function MessageArea({ threadId, messages: externalMessages, isExecution }: MessageAreaProps) {
  const { data: fetchedMessages, isLoading } = useChatMessages(threadId ?? "");
  const messages = externalMessages ?? fetchedMessages ?? [];
  const bottomRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [showScrollButton, setShowScrollButton] = useState(false);

  const grouped = useMemo(() => groupMessages(messages), [messages]);

  const scrollToBottom = useCallback(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  // Auto-scroll on new messages
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isNearBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight < 100;

    if (isNearBottom) {
      scrollToBottom();
    }
  }, [messages.length, scrollToBottom]);

  // Show/hide scroll button
  const handleScroll = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    setShowScrollButton(distanceFromBottom > 200);
  }, []);

  if (!threadId) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1} strokeLinecap="round" strokeLinejoin="round" className="text-text-muted/20 mb-4">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
        <p className="text-sm text-text-secondary">Select a thread or create a new one</p>
        <p className="mt-1 text-xs text-text-muted/60">Your conversations will appear here</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex flex-1 flex-col gap-4 p-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className={`flex gap-3 ${i % 2 === 0 ? "" : "flex-row-reverse"}`}>
            <Skeleton className="h-7 w-7 shrink-0 rounded-full" />
            <Skeleton className={`h-16 rounded-xl ${i % 2 === 0 ? "w-2/3" : "w-1/2"}`} />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="relative flex flex-1 flex-col overflow-hidden">
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-4 py-3"
      >
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <p className="text-sm text-text-secondary">No messages yet</p>
            <p className="mt-1 text-xs text-text-muted/60">Send a message to get started</p>
          </div>
        ) : (
          <div className="space-y-1">
            {grouped.map((item, i) => {
              if (item.type === "tool_group") {
                return <ToolGroup key={`tg-${i}`} messages={item.messages} isExecution={isExecution} />;
              }
              if (item.type === "execution_start") {
                const meta = item.message.metadata as Record<string, unknown>;
                return (
                  <ExecutionStartCard
                    key={item.message.id}
                    taskId={(meta["taskId"] as string) ?? ""}
                    taskTitle={item.message.content.replace("Execution agent spawned for task: ", "")}
                  />
                );
              }
              if (item.type === "execution_complete") {
                return (
                  <ExecutionCompleteCard
                    key={item.message.id}
                    taskId=""
                    summary={item.message.content}
                    success={!item.message.content.includes("failed")}
                  />
                );
              }
              return (
                <ChatMessageBubble
                  key={item.message.id}
                  message={item.message}
                  isExecution={isExecution && item.message.role === "assistant"}
                />
              );
            })}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Scroll to bottom button */}
      {showScrollButton && (
        <button
          onClick={scrollToBottom}
          className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5 rounded-full bg-bg-surface border border-border-default px-3 py-1.5 text-xs text-text-secondary shadow-lg shadow-black/30 transition-all hover:bg-bg-elevated hover:text-text-primary animate-fade-in"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <polyline points="6 9 12 15 18 9" />
          </svg>
          Scroll to bottom
        </button>
      )}
    </div>
  );
}
