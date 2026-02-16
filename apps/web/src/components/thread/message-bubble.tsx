"use client";

import { cn } from "@/lib/utils";
import { User, Bot, Info } from "lucide-react";
import { CopyButton } from "./copy-button";
import { MessageTimestamp } from "./message-timestamp";
import { MarkdownRenderer } from "@/components/chat/chat-message";
import type { Message } from "@/types/chat";

// ─── Types ──────────────────────────────────────────────────────────────────

interface MessageBubbleProps {
  message: Message;
  className?: string;
}

// ─── Component ──────────────────────────────────────────────────────────────

export function MessageBubble({ message, className }: MessageBubbleProps) {
  const metadata = (
    message as unknown as { metadata?: Record<string, unknown> }
  ).metadata;
  const isQueued = metadata?.queued === true;

  if (message.role === "system") {
    return <SystemMessage message={message} className={className} />;
  }

  const isUser = message.role === "user";

  return (
    <div
      className={cn(
        "group flex gap-3 px-4 py-3",
        isUser ? "flex-row-reverse" : "flex-row",
        className,
      )}
    >
      {/* Avatar */}
      <div
        className={cn(
          "flex h-7 w-7 shrink-0 items-center justify-center rounded-full",
          isUser
            ? "bg-[#FF6B2B]/20 text-[#FF6B2B]"
            : "bg-muted text-muted-foreground",
        )}
      >
        {isUser ? (
          <User className="h-3.5 w-3.5" />
        ) : (
          <Bot className="h-3.5 w-3.5" />
        )}
      </div>

      {/* Bubble */}
      <div
        className={cn(
          "max-w-[80%] rounded-lg px-3 py-2",
          isUser
            ? "bg-[#FF6B2B]/10 text-foreground"
            : "bg-muted/50 text-foreground",
          isQueued && "opacity-60 border border-dashed border-yellow-500/30",
        )}
      >
        {isUser ? (
          <div className="whitespace-pre-wrap break-words text-sm">
            {message.content}
          </div>
        ) : (
          <MarkdownRenderer text={message.content} />
        )}

        {/* Footer */}
        <div className="mt-1 flex items-center gap-2">
          <MessageTimestamp timestamp={message.createdAt} />
          {isQueued && (
            <span className="text-[10px] text-yellow-400">Queued</span>
          )}
          <CopyButton
            text={message.content}
            className="opacity-0 group-hover:opacity-100 transition-opacity"
          />
        </div>
      </div>
    </div>
  );
}

// ─── System Message ─────────────────────────────────────────────────────────

function SystemMessage({
  message,
  className,
}: {
  message: Message;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-center gap-2 px-4 py-2",
        className,
      )}
    >
      <Info className="h-3 w-3 text-muted-foreground/40" />
      <span className="text-xs text-muted-foreground/50">
        {message.content}
      </span>
    </div>
  );
}
