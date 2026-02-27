"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useChatMessages } from "@/hooks/use-queries";
import type { ChatMessage } from "@/lib/types";
import { Skeleton } from "@/components/ui/skeleton";

function formatTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === "user";
  const isSystem = message.role === "system";

  if (isSystem) {
    return (
      <div className="flex justify-center py-2 animate-fade-in">
        <span className="rounded-full bg-charcoal-200 px-3 py-1 text-[11px] text-cream-500">
          {message.content}
        </span>
      </div>
    );
  }

  return (
    <div className={`flex gap-3 py-2 animate-fade-in ${isUser ? "flex-row-reverse" : ""}`}>
      {/* Avatar */}
      <div className={`mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
        isUser
          ? "bg-teal-500/20"
          : "bg-fennec-red-500/20"
      }`}>
        {isUser ? (
          <span className="text-[10px] font-bold text-teal-400">U</span>
        ) : (
          <span className="text-[10px] font-bold text-fennec-red-400">F</span>
        )}
      </div>

      {/* Bubble */}
      <div className={`group max-w-[75%] ${isUser ? "items-end" : "items-start"}`}>
        <div className={`rounded-xl px-3.5 py-2.5 text-sm leading-relaxed ${
          isUser
            ? "bg-teal-500/15 text-cream-100 border border-teal-500/20"
            : "bg-charcoal-200 text-cream-200 border border-charcoal-50/20"
        }`}>
          <div className="whitespace-pre-wrap break-words">
            {message.content}
          </div>
        </div>
        <span className="mt-1 block text-[10px] text-cream-500/50 opacity-0 transition-opacity group-hover:opacity-100">
          {formatTime(message.createdAt)}
        </span>
      </div>
    </div>
  );
}

interface MessageAreaProps {
  threadId: string | null;
  messages?: ChatMessage[];
}

export function MessageArea({ threadId, messages: externalMessages }: MessageAreaProps) {
  const { data: fetchedMessages, isLoading } = useChatMessages(threadId ?? "");
  const messages = externalMessages ?? fetchedMessages ?? [];
  const bottomRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [showScrollButton, setShowScrollButton] = useState(false);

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
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1} strokeLinecap="round" strokeLinejoin="round" className="text-cream-500/20 mb-4">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
        <p className="text-sm text-cream-400">Select a thread or create a new one</p>
        <p className="mt-1 text-xs text-cream-500/60">Your conversations will appear here</p>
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
            <p className="text-sm text-cream-400">No messages yet</p>
            <p className="mt-1 text-xs text-cream-500/60">Send a message to get started</p>
          </div>
        ) : (
          <div className="space-y-1">
            {messages.map((msg) => (
              <MessageBubble key={msg.id} message={msg} />
            ))}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Scroll to bottom button */}
      {showScrollButton && (
        <button
          onClick={scrollToBottom}
          className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5 rounded-full bg-charcoal-200 border border-charcoal-50/30 px-3 py-1.5 text-xs text-cream-400 shadow-lg shadow-black/30 transition-all hover:bg-charcoal-100 hover:text-cream-200 animate-fade-in"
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
