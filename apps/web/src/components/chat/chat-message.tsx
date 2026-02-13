"use client";

import { useState, useCallback } from "react";
import { cn } from "@/lib/utils";
import { TaskProposalCard } from "@/components/chat/task-proposal-card";
import { Bot, Copy, Check, File } from "lucide-react";
import type { Message, TaskProposal } from "@/types/chat";

function parseTaskProposals(content: string): {
  text: string;
  proposals: TaskProposal[];
} {
  const proposals: TaskProposal[] = [];
  const text = content.replace(
    /```json\s*(\{[\s\S]*?"type"\s*:\s*"task_proposal"[\s\S]*?\})\s*```/g,
    (_, json) => {
      try {
        const parsed = JSON.parse(json);
        if (parsed.type === "task_proposal") {
          proposals.push(parsed);
          return "";
        }
      } catch {
        // not valid JSON
      }
      return _;
    },
  );
  return { text: text.trim(), proposals };
}

/* ── Copy button for code blocks ─────────────────────────────────── */
function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [text]);

  return (
    <button
      onClick={handleCopy}
      className="flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] text-muted-foreground/70 transition-all duration-200 hover:bg-accent hover:text-muted-foreground"
      aria-label="Copy code"
    >
      {copied ? (
        <>
          <Check className="h-3 w-3 text-emerald-400" />
          <span className="text-emerald-400">Copied</span>
        </>
      ) : (
        <>
          <Copy className="h-3 w-3" />
          <span>Copy</span>
        </>
      )}
    </button>
  );
}

/* ── Markdown renderer ───────────────────────────────────────────── */
function renderMarkdown(text: string) {
  const lines = text.split("\n");
  const result: React.ReactNode[] = [];
  let inCodeBlock = false;
  let codeLines: string[] = [];
  let codeLang = "";

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (line.startsWith("```")) {
      if (!inCodeBlock) {
        inCodeBlock = true;
        codeLang = line.slice(3).trim();
        codeLines = [];
        continue;
      } else {
        inCodeBlock = false;
        const codeContent = codeLines.join("\n");
        result.push(
          <div
            key={i}
            className="my-3 rounded-xl bg-muted/60 border border-border/50 overflow-hidden shadow-sm"
          >
            <div className="flex items-center justify-between px-4 py-2 border-b border-border/50 bg-muted/30">
              <span className="text-[11px] font-medium text-muted-foreground/70 uppercase tracking-wider">
                {codeLang || "code"}
              </span>
              <CopyButton text={codeContent} />
            </div>
            <pre className="p-4 overflow-x-auto text-[13px] font-mono leading-[1.7] text-foreground/90">
              <code>{codeContent}</code>
            </pre>
          </div>,
        );
        continue;
      }
    }

    if (inCodeBlock) {
      codeLines.push(line);
      continue;
    }

    if (line.trim() === "") {
      result.push(<div key={i} className="h-3" />);
      continue;
    }

    const headerMatch = line.match(/^(#{1,3})\s+(.*)$/);
    if (headerMatch) {
      const level = headerMatch[1].length;
      const cls =
        level === 1
          ? "text-base font-semibold mt-5 mb-2.5 text-foreground tracking-tight"
          : level === 2
            ? "text-[15px] font-semibold mt-4 mb-2 text-foreground/95 tracking-tight"
            : "text-sm font-medium mt-3 mb-1.5 text-muted-foreground";
      result.push(
        <p key={i} className={cls}>
          {renderInline(headerMatch[2])}
        </p>,
      );
      continue;
    }

    const listMatch = line.match(/^(\d+\.)\s+(.*)$/);
    if (listMatch) {
      result.push(
        <div key={i} className="flex gap-3 ml-1 my-1.5">
          <span className="text-muted-foreground/60 text-sm tabular-nums shrink-0 w-5 text-right font-mono">
            {listMatch[1]}
          </span>
          <span className="text-sm leading-relaxed text-foreground/90">
            {renderInline(listMatch[2])}
          </span>
        </div>,
      );
      continue;
    }

    const bulletMatch = line.match(/^[-*]\s+(.*)$/);
    if (bulletMatch) {
      result.push(
        <div key={i} className="flex gap-3 ml-1 my-1.5">
          <span className="text-muted-foreground/50 mt-[9px] shrink-0">
            <svg width="5" height="5" viewBox="0 0 5 5">
              <circle cx="2.5" cy="2.5" r="2.5" fill="currentColor" />
            </svg>
          </span>
          <span className="text-sm leading-relaxed text-foreground/90">
            {renderInline(bulletMatch[1])}
          </span>
        </div>,
      );
      continue;
    }

    result.push(
      <p key={i} className="text-sm leading-[1.7] my-1 text-foreground/90">
        {renderInline(line)}
      </p>,
    );
  }

  return result;
}

/* ── Inline markdown (bold, italic, code) ────────────────────────── */
function renderInline(text: string) {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*(.+?)\*\*|\*(.+?)\*|`(.+?)`)/g;
  let last = 0;
  let match;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    if (match[2]) {
      parts.push(
        <strong key={match.index} className="font-semibold text-foreground">
          {match[2]}
        </strong>,
      );
    } else if (match[3]) {
      parts.push(
        <em key={match.index} className="italic text-foreground/85">
          {match[3]}
        </em>,
      );
    } else if (match[4]) {
      parts.push(
        <code
          key={match.index}
          className="rounded-md bg-muted/60 border border-border/50 px-1.5 py-0.5 text-[12.5px] font-mono text-foreground/90"
        >
          {match[4]}
        </code>,
      );
    }
    last = match.index + match[0].length;
  }

  if (last < text.length) parts.push(text.slice(last));
  return parts.length === 1 ? parts[0] : parts;
}

/* ── Timestamp formatter ─────────────────────────────────────────── */
function formatTimestamp(dateStr: string) {
  try {
    const d = new Date(dateStr);
    return d.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  } catch {
    return "";
  }
}

/* ── File size formatter ──────────────────────────────────────────── */
function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/* ── Component ───────────────────────────────────────────────────── */
interface ChatMessageProps {
  message: Message;
  threadId?: string;
}

export function ChatMessage({ message, threadId }: ChatMessageProps) {
  const [showTimestamp, setShowTimestamp] = useState(false);
  const isUser = message.role === "user";
  const { text, proposals } = isUser
    ? { text: message.content, proposals: [] }
    : parseTaskProposals(message.content);

  const timestamp = formatTimestamp(message.createdAt);

  /* ── User bubble ─────────────────────────────────────────────── */
  if (isUser) {
    return (
      <div
        className="flex justify-end px-4 py-2 animate-slide-in-right"
        onMouseEnter={() => setShowTimestamp(true)}
        onMouseLeave={() => setShowTimestamp(false)}
      >
        <div className="relative max-w-[80%] group">
          {/* Timestamp tooltip */}
          <div
            className={cn(
              "absolute -left-2 top-1/2 -translate-x-full -translate-y-1/2 rounded-lg bg-popover/95 backdrop-blur-sm border border-border/50 px-2.5 py-1 text-[11px] text-muted-foreground shadow-lg whitespace-nowrap transition-all duration-200 pointer-events-none z-10",
              showTimestamp ? "opacity-100 scale-100" : "opacity-0 scale-95",
            )}
          >
            {timestamp}
          </div>
          <div className="rounded-2xl rounded-br-md bg-primary px-4 py-3 shadow-sm border border-primary/20">
            {message.attachments && message.attachments.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-2">
                {message.attachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center gap-1.5 rounded-md bg-primary-foreground/10 px-2 py-0.5 text-[11px] text-primary-foreground/80"
                  >
                    <File className="h-3 w-3" />
                    <span className="max-w-[100px] truncate">{att.name}</span>
                    <span className="opacity-60">
                      {formatFileSize(att.size)}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <p className="text-sm leading-relaxed whitespace-pre-wrap text-primary-foreground">
              {text}
            </p>
          </div>
        </div>
      </div>
    );
  }

  /* ── Assistant bubble ────────────────────────────────────────── */
  return (
    <div
      className="flex gap-3.5 px-4 py-4 animate-slide-in-left"
      onMouseEnter={() => setShowTimestamp(true)}
      onMouseLeave={() => setShowTimestamp(false)}
    >
      <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-foreground to-foreground/80 text-background mt-0.5 shadow-sm">
        <Bot className="h-4 w-4" />
      </div>
      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-sm text-foreground">Fennec</span>
          <span
            className={cn(
              "text-[11px] text-muted-foreground/60 transition-opacity duration-200",
              showTimestamp ? "opacity-100" : "opacity-0",
            )}
          >
            {timestamp}
          </span>
        </div>
        <div className="mt-1">{renderMarkdown(text)}</div>
        {proposals.map((p, i) => (
          <TaskProposalCard
            key={i}
            proposal={p}
            threadId={threadId || message.threadId}
          />
        ))}
      </div>
    </div>
  );
}
