"use client";

import { useState, useMemo } from "react";
import { cn } from "@/lib/utils";
import { ChevronDown, ChevronRight, Wrench, Check, X } from "lucide-react";
import type { StreamingMessage } from "@/hooks/use-thread-stream";
import { renderMarkdown } from "@/components/chat/chat-message";

// ─── Tool use/result grouping ────────────────────────────────

function ToolUseBadge({ content }: { content: string }) {
  const [expanded, setExpanded] = useState(false);

  // Try to parse tool name from content
  let toolName = "Tool";
  let input: string | null = null;
  try {
    const parsed = JSON.parse(content);
    if (parsed.name) toolName = parsed.name;
    if (parsed.input) input = JSON.stringify(parsed.input, null, 2);
  } catch {
    toolName = content.slice(0, 40);
  }

  return (
    <div className="rounded-lg border border-border/50 bg-muted/30 overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-2 px-3 py-2 w-full text-left hover:bg-muted/50 transition-colors"
      >
        <Wrench className="h-3.5 w-3.5 text-muted-foreground/70 shrink-0" />
        <span className="text-xs font-medium text-muted-foreground truncate">
          {toolName}
        </span>
        {expanded ? (
          <ChevronDown className="h-3 w-3 text-muted-foreground/50 ml-auto shrink-0" />
        ) : (
          <ChevronRight className="h-3 w-3 text-muted-foreground/50 ml-auto shrink-0" />
        )}
      </button>
      {expanded && input && (
        <pre className="px-3 pb-2 text-[11px] font-mono text-muted-foreground/70 overflow-x-auto max-h-48 overflow-y-auto">
          {input}
        </pre>
      )}
    </div>
  );
}

function ToolResultBadge({ content }: { content: string }) {
  const [expanded, setExpanded] = useState(false);

  let isError = false;
  let displayContent = content;
  try {
    const parsed = JSON.parse(content);
    isError = parsed.is_error === true || parsed.error != null;
    displayContent = parsed.content || parsed.output || content;
  } catch {
    // Use raw content
  }

  return (
    <div
      className={cn(
        "rounded-lg border overflow-hidden",
        isError
          ? "border-red-500/30 bg-red-500/5"
          : "border-emerald-500/30 bg-emerald-500/5",
      )}
    >
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-2 px-3 py-2 w-full text-left hover:bg-muted/20 transition-colors"
      >
        {isError ? (
          <X className="h-3.5 w-3.5 text-red-400 shrink-0" />
        ) : (
          <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
        )}
        <span
          className={cn(
            "text-xs font-medium truncate",
            isError ? "text-red-400" : "text-emerald-400",
          )}
        >
          {isError ? "Error" : "Result"}
        </span>
        {expanded ? (
          <ChevronDown className="h-3 w-3 text-muted-foreground/50 ml-auto shrink-0" />
        ) : (
          <ChevronRight className="h-3 w-3 text-muted-foreground/50 ml-auto shrink-0" />
        )}
      </button>
      {expanded && (
        <pre className="px-3 pb-2 text-[11px] font-mono text-muted-foreground/70 overflow-x-auto max-h-48 overflow-y-auto whitespace-pre-wrap">
          {displayContent}
        </pre>
      )}
    </div>
  );
}

// ─── Grouped rendering types ──────────────────────────────────

type MessageGroup =
  | { type: "text"; message: StreamingMessage }
  | {
      type: "tool_group";
      toolUse: StreamingMessage;
      toolResult: StreamingMessage | null;
      durationMs: number | null;
    }
  | { type: "standalone_tool"; message: StreamingMessage };

function groupMessages(messages: StreamingMessage[]): MessageGroup[] {
  const groups: MessageGroup[] = [];
  let i = 0;
  while (i < messages.length) {
    const msg = messages[i];
    if (msg.messageType === "tool_use") {
      // Look ahead for a matching tool_result
      const next = i + 1 < messages.length ? messages[i + 1] : null;
      if (next && next.messageType === "tool_result") {
        const useTime = new Date(msg.timestamp).getTime();
        const resultTime = new Date(next.timestamp).getTime();
        const durationMs =
          !isNaN(useTime) && !isNaN(resultTime) ? resultTime - useTime : null;
        groups.push({
          type: "tool_group",
          toolUse: msg,
          toolResult: next,
          durationMs,
        });
        i += 2;
        continue;
      }
      // Standalone tool_use (result hasn't arrived yet)
      groups.push({ type: "standalone_tool", message: msg });
    } else if (msg.messageType === "tool_result") {
      // Orphan tool_result
      groups.push({ type: "standalone_tool", message: msg });
    } else {
      groups.push({ type: "text", message: msg });
    }
    i++;
  }
  return groups;
}

// ─── Typing indicator dots ────────────────────────────────────

function TypingDots() {
  return (
    <span className="inline-flex items-center gap-0.5 ml-1">
      <span
        className="h-1 w-1 rounded-full bg-[#FF6B2B] animate-bounce"
        style={{ animationDelay: "0ms" }}
      />
      <span
        className="h-1 w-1 rounded-full bg-[#FF6B2B] animate-bounce"
        style={{ animationDelay: "150ms" }}
      />
      <span
        className="h-1 w-1 rounded-full bg-[#FF6B2B] animate-bounce"
        style={{ animationDelay: "300ms" }}
      />
    </span>
  );
}

// ─── Streaming message list ──────────────────────────────────

interface StreamingMessagesProps {
  messages: StreamingMessage[];
}

export function StreamingMessages({ messages }: StreamingMessagesProps) {
  const groups = useMemo(() => groupMessages(messages), [messages]);

  if (messages.length === 0) return null;

  // Determine if last message is assistant text (for typing indicator)
  const lastMsg = messages[messages.length - 1];
  const showTypingDots = lastMsg && lastMsg.messageType === "assistant";

  return (
    <div className="px-4 py-2 space-y-2 animate-fade-in">
      {groups.map((group) => {
        if (group.type === "tool_group") {
          return (
            <div
              key={group.toolUse.id}
              className="rounded-lg border border-border/30 bg-muted/10 p-1 space-y-1"
            >
              <ToolUseBadge content={group.toolUse.content} />
              {group.toolResult && (
                <div className="flex items-center">
                  <div className="flex-1">
                    <ToolResultBadge content={group.toolResult.content} />
                  </div>
                  {group.durationMs != null && group.durationMs >= 0 && (
                    <span className="text-[10px] text-muted-foreground/40 ml-auto pl-2 shrink-0">
                      {group.durationMs}ms
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        }

        if (group.type === "standalone_tool") {
          const msg = group.message;
          if (msg.messageType === "tool_use") {
            return <ToolUseBadge key={msg.id} content={msg.content} />;
          }
          return <ToolResultBadge key={msg.id} content={msg.content} />;
        }

        // text message
        const msg = group.message;
        return <div key={msg.id}>{renderMarkdown(msg.content)}</div>;
      })}
      {showTypingDots && <TypingDots />}
    </div>
  );
}
