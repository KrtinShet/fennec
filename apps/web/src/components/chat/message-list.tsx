"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { ChatMessage } from "./chat-message";
import { MessageSquare, ArrowDown, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Message } from "@/types/chat";

interface MessageListProps {
  messages: Message[];
  loading?: boolean;
  threadId?: string;
}

/* ── Skeleton loading state ──────────────────────────────────────── */
function LoadingSkeleton() {
  return (
    <div className="mx-auto max-w-3xl flex flex-col gap-6 p-6">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="flex gap-3.5 animate-fade-in"
          style={{ animationDelay: `${i * 100}ms` }}
        >
          <div
            className="h-8 w-8 rounded-full bg-muted animate-skeleton-pulse"
            style={{ animationDelay: `${i * 150}ms` }}
          />
          <div className="flex flex-col gap-2.5 flex-1">
            <div
              className="h-3 w-20 rounded-md bg-muted animate-skeleton-pulse"
              style={{ animationDelay: `${i * 150 + 50}ms` }}
            />
            <div
              className="w-full rounded-2xl bg-muted animate-skeleton-pulse"
              style={{
                height: i === 1 ? "72px" : i === 2 ? "48px" : "56px",
                animationDelay: `${i * 150 + 100}ms`,
              }}
            />
            {i === 0 && (
              <div
                className="h-10 w-3/4 rounded-2xl bg-muted animate-skeleton-pulse"
                style={{ animationDelay: "250ms" }}
              />
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ── Empty state ─────────────────────────────────────────────────── */
function EmptyState() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-5 text-center animate-fade-in px-4">
      <div className="relative">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-muted to-muted/60 shadow-sm border border-border/50">
          <Sparkles className="h-7 w-7 text-muted-foreground/70" />
        </div>
        <div className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-foreground text-background shadow-sm">
          <MessageSquare className="h-3 w-3" />
        </div>
      </div>
      <div>
        <p className="text-lg font-semibold tracking-tight">
          Start a conversation
        </p>
        <p className="text-sm text-muted-foreground/70 mt-1.5 max-w-xs leading-relaxed">
          Ask Fennec anything. Describe a feature, debug a problem, or plan your
          next sprint.
        </p>
      </div>
    </div>
  );
}

/* ── Date separator ──────────────────────────────────────────────── */
function formatDateSeparator(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const msgDate = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const diff = today.getTime() - msgDate.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    if (days === 0) return "Today";
    if (days === 1) return "Yesterday";
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  } catch {
    return "";
  }
}

function isSameDay(a: string, b: string): boolean {
  try {
    const da = new Date(a);
    const db = new Date(b);
    return (
      da.getFullYear() === db.getFullYear() &&
      da.getMonth() === db.getMonth() &&
      da.getDate() === db.getDate()
    );
  } catch {
    return true;
  }
}

function DateSeparator({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <div className="flex-1 h-px bg-border/40" />
      <span className="text-[11px] font-medium text-muted-foreground/60 uppercase tracking-wider">
        {label}
      </span>
      <div className="flex-1 h-px bg-border/40" />
    </div>
  );
}

/* ── MessageList ─────────────────────────────────────────────────── */
export function MessageList({ messages, loading, threadId }: MessageListProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const [showScrollButton, setShowScrollButton] = useState(false);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    bottomRef.current?.scrollIntoView({ behavior });
  }, []);

  /* Auto-scroll on new messages */
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    // Only auto-scroll if user is near the bottom
    const threshold = 150;
    const isNearBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight <
      threshold;
    if (isNearBottom) {
      scrollToBottom();
    }
  }, [messages.length, scrollToBottom]);

  /* Track scroll position for "scroll to bottom" button */
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const handleScroll = () => {
      const threshold = 200;
      const isNearBottom =
        container.scrollHeight - container.scrollTop - container.clientHeight <
        threshold;
      setShowScrollButton(!isNearBottom);
    };

    container.addEventListener("scroll", handleScroll, { passive: true });
    return () => container.removeEventListener("scroll", handleScroll);
  }, []);

  if (loading) return <LoadingSkeleton />;
  if (messages.length === 0) return <EmptyState />;

  /* Build message list with date separators */
  const elements: React.ReactNode[] = [];
  for (let i = 0; i < messages.length; i++) {
    const msg = messages[i];
    const prev = i > 0 ? messages[i - 1] : null;
    if (!prev || !isSameDay(prev.createdAt, msg.createdAt)) {
      const label = formatDateSeparator(msg.createdAt);
      if (label) {
        elements.push(<DateSeparator key={`sep-${msg.id}`} label={label} />);
      }
    }
    elements.push(
      <ChatMessage key={msg.id} message={msg} threadId={threadId} />,
    );
  }

  return (
    <div
      ref={scrollContainerRef}
      className="flex flex-1 flex-col overflow-y-auto scroll-smooth relative"
    >
      <div className="mx-auto flex w-full max-w-3xl flex-col py-4">
        {elements}
        <div ref={bottomRef} />
      </div>

      {/* Scroll-to-bottom FAB */}
      <button
        onClick={() => scrollToBottom()}
        className={cn(
          "fixed bottom-28 left-1/2 -translate-x-1/2 z-30 flex h-9 w-9 items-center justify-center rounded-full bg-card border border-border shadow-lg transition-all duration-300",
          showScrollButton
            ? "opacity-100 translate-y-0 scale-100"
            : "opacity-0 translate-y-4 scale-90 pointer-events-none",
        )}
        aria-label="Scroll to bottom"
      >
        <ArrowDown className="h-4 w-4 text-muted-foreground" />
      </button>
    </div>
  );
}
