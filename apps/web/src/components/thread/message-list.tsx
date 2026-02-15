"use client";

import { useRef, useEffect, useState, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Bot } from "lucide-react";
import { MessageBubble } from "./message-bubble";
import { ToolCallMessage } from "./tool-call-message";
import { StreamingText } from "./streaming-text";
import type { Message } from "@/types/chat";
import type { StreamingMessage } from "@/hooks/use-thread-stream";

// ─── Streaming Message ──────────────────────────────────────────────────────

function StreamingBubble({ message }: { message: StreamingMessage }) {
  if (
    message.messageType === "tool_result" ||
    message.messageType === "tool_use"
  ) {
    return (
      <div className="px-4 py-2">
        <ToolCallMessage
          toolName={message.messageType === "tool_use" ? "Tool" : "Result"}
          status="running"
          output={message.content}
        />
      </div>
    );
  }

  return (
    <div className="group flex gap-3 px-4 py-3">
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Bot className="h-3.5 w-3.5" />
      </div>
      <div className="max-w-[80%] rounded-lg bg-muted/50 px-3 py-2 text-sm text-foreground">
        <StreamingText content={message.content} isStreaming />
      </div>
    </div>
  );
}

// ─── Typing Indicator ───────────────────────────────────────────────────────

function TypingIndicator() {
  return (
    <div className="flex gap-3 px-4 py-3">
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Bot className="h-3.5 w-3.5" />
      </div>
      <div className="flex items-center gap-1 rounded-lg bg-muted/50 px-3 py-2">
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/50 [animation-delay:-0.3s]" />
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/50 [animation-delay:-0.15s]" />
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/50" />
      </div>
    </div>
  );
}

// ─── Empty State ────────────────────────────────────────────────────────────

function EmptyState() {
  return (
    <div className="flex flex-1 items-center justify-center p-8">
      <div className="text-center">
        <Bot className="mx-auto h-10 w-10 text-muted-foreground/30" />
        <p className="mt-3 text-sm text-muted-foreground/60">
          Start a conversation
        </p>
      </div>
    </div>
  );
}

// ─── Message List ───────────────────────────────────────────────────────────

interface MessageListProps {
  messages: Message[];
  streamingMessages: StreamingMessage[];
  isStreaming: boolean;
  className?: string;
}

export function MessageList({
  messages,
  streamingMessages,
  isStreaming,
  className,
}: MessageListProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const [autoScroll, setAutoScroll] = useState(true);

  const scrollToBottom = useCallback(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    if (autoScroll) {
      scrollToBottom();
    }
  }, [messages.length, streamingMessages.length, autoScroll, scrollToBottom]);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 50;
    setAutoScroll(atBottom);
  }, []);

  if (messages.length === 0 && streamingMessages.length === 0 && !isStreaming) {
    return <EmptyState />;
  }

  return (
    <div
      ref={scrollRef}
      onScroll={handleScroll}
      className={cn("flex-1 overflow-y-auto", className)}
    >
      {messages.map((msg) => (
        <MessageBubble key={msg.id} message={msg} />
      ))}

      {streamingMessages.map((msg) => (
        <StreamingBubble key={msg.id} message={msg} />
      ))}

      {isStreaming && streamingMessages.length === 0 && <TypingIndicator />}

      <div ref={bottomRef} />
    </div>
  );
}
