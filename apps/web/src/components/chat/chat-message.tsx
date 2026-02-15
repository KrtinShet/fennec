"use client";

import { useState, useCallback } from "react";
import { TaskProposalCard } from "@/components/chat/task-proposal-card";
import { Copy, Check, File } from "lucide-react";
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
export function renderMarkdown(text: string) {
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

    if (/^[-*_]{3,}$/.test(line.trim())) {
      result.push(<hr key={i} className="my-4 border-border/40" />);
      continue;
    }

    // ── Table detection ──────────────────────────────────────
    if (line.trimStart().startsWith("|")) {
      const tableLines: string[] = [line];
      let j = i + 1;
      while (j < lines.length && lines[j].trimStart().startsWith("|")) {
        tableLines.push(lines[j]);
        j++;
      }
      if (tableLines.length >= 2) {
        const parseRow = (row: string) =>
          row
            .split("|")
            .slice(1, -1)
            .map((c) => c.trim());
        const headerCells = parseRow(tableLines[0]);
        // Skip separator row (|---|---|)
        const isSep = (r: string) => /^\|[\s:*-|]+\|$/.test(r.trim());
        const dataStart = isSep(tableLines[1]) ? 2 : 1;
        const bodyRows = tableLines.slice(dataStart).filter((r) => !isSep(r));

        result.push(
          <div
            key={i}
            className="my-3 overflow-x-auto rounded-lg border border-border/50"
          >
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/50 bg-muted/30">
                  {headerCells.map((cell, ci) => (
                    <th
                      key={ci}
                      className="px-3 py-2 text-left text-xs font-semibold text-muted-foreground"
                    >
                      {renderInline(cell)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {bodyRows.map((row, ri) => {
                  const cells = parseRow(row);
                  return (
                    <tr
                      key={ri}
                      className="border-b border-border/30 last:border-0"
                    >
                      {cells.map((cell, ci) => (
                        <td key={ci} className="px-3 py-2 text-foreground/90">
                          {renderInline(cell)}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>,
        );
        i = j - 1;
        continue;
      }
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
  const isUser = message.role === "user";
  const { text, proposals } = isUser
    ? { text: message.content, proposals: [] }
    : parseTaskProposals(message.content);

  /* ── User message ──────────────────────────────────────────── */
  if (isUser) {
    return (
      <div className="flex justify-end px-4 py-1 animate-slide-in-right">
        <div className="max-w-[80%]">
          {message.attachments && message.attachments.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-1.5 justify-end">
              {message.attachments.map((att) => (
                <div
                  key={att.id}
                  className="flex items-center gap-1.5 rounded-md bg-muted/60 px-2 py-0.5 text-[11px] text-muted-foreground"
                >
                  <File className="h-3 w-3" />
                  <span className="max-w-[100px] truncate">{att.name}</span>
                  <span className="opacity-60">{formatFileSize(att.size)}</span>
                </div>
              ))}
            </div>
          )}
          <div className="rounded-xl bg-primary px-3.5 py-2.5">
            <p className="text-sm leading-relaxed whitespace-pre-wrap text-primary-foreground">
              {text}
            </p>
          </div>
        </div>
      </div>
    );
  }

  /* ── Assistant message ─────────────────────────────────────── */
  return (
    <div className="px-4 py-2 animate-slide-in-left">
      <div>{renderMarkdown(text)}</div>
      {proposals.map((p, i) => (
        <TaskProposalCard
          key={i}
          proposal={p}
          threadId={threadId || message.threadId}
        />
      ))}
    </div>
  );
}
