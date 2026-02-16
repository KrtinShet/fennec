"use client";

import {
  useState,
  useCallback,
  memo,
  type ComponentPropsWithoutRef,
} from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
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

/* ── Markdown renderer using react-markdown ──────────────────────── */
const markdownComponents: ComponentPropsWithoutRef<
  typeof ReactMarkdown
>["components"] = {
  // Fenced code blocks
  pre({ children }) {
    return <>{children}</>;
  },
  code({ className, children, ...props }) {
    const match = /language-(\w+)/.exec(className || "");
    const codeStr = String(children).replace(/\n$/, "");

    // Block code (has language class from fenced block)
    if (match || (className && className.includes("language-"))) {
      const lang = match?.[1] || "code";
      return (
        <div className="my-3 rounded-xl bg-muted/60 border border-border/50 overflow-hidden shadow-sm">
          <div className="flex items-center justify-between px-4 py-2 border-b border-border/50 bg-muted/30">
            <span className="text-[11px] font-medium text-muted-foreground/70 uppercase tracking-wider">
              {lang}
            </span>
            <CopyButton text={codeStr} />
          </div>
          <pre className="p-4 overflow-x-auto text-[13px] font-mono leading-[1.7] text-foreground/90">
            <code>{codeStr}</code>
          </pre>
        </div>
      );
    }

    // Multi-line code without language — still render as block
    if (codeStr.includes("\n")) {
      return (
        <div className="my-3 rounded-xl bg-muted/60 border border-border/50 overflow-hidden shadow-sm">
          <div className="flex items-center justify-between px-4 py-2 border-b border-border/50 bg-muted/30">
            <span className="text-[11px] font-medium text-muted-foreground/70 uppercase tracking-wider">
              code
            </span>
            <CopyButton text={codeStr} />
          </div>
          <pre className="p-4 overflow-x-auto text-[13px] font-mono leading-[1.7] text-foreground/90">
            <code>{codeStr}</code>
          </pre>
        </div>
      );
    }

    // Inline code
    return (
      <code
        className="rounded-md bg-muted/60 border border-border/50 px-1.5 py-0.5 text-[12.5px] font-mono text-foreground/90"
        {...props}
      >
        {children}
      </code>
    );
  },

  // Headings
  h1({ children }) {
    return (
      <p className="text-base font-semibold mt-5 mb-2.5 text-foreground tracking-tight">
        {children}
      </p>
    );
  },
  h2({ children }) {
    return (
      <p className="text-[15px] font-semibold mt-4 mb-2 text-foreground/95 tracking-tight">
        {children}
      </p>
    );
  },
  h3({ children }) {
    return (
      <p className="text-sm font-medium mt-3 mb-1.5 text-muted-foreground">
        {children}
      </p>
    );
  },

  // Paragraphs
  p({ children }) {
    return (
      <p className="text-sm leading-[1.7] my-1 text-foreground/90">
        {children}
      </p>
    );
  },

  // Bold / italic
  strong({ children }) {
    return (
      <strong className="font-semibold text-foreground">{children}</strong>
    );
  },
  em({ children }) {
    return <em className="italic text-foreground/85">{children}</em>;
  },

  // Ordered list — uses CSS counters for numbering
  ol({ children }) {
    return (
      <ol className="ml-1 my-1.5 space-y-1 list-decimal pl-6 marker:text-muted-foreground/60 marker:text-sm marker:font-mono">
        {children}
      </ol>
    );
  },
  // Unordered list
  ul({ children }) {
    return (
      <ul className="ml-1 my-1.5 space-y-1 list-disc pl-6 marker:text-muted-foreground/50">
        {children}
      </ul>
    );
  },
  li({ children }) {
    return (
      <li className="text-sm leading-relaxed text-foreground/90 pl-1">
        {children}
      </li>
    );
  },

  // Horizontal rule
  hr() {
    return <hr className="my-4 border-border/40" />;
  },

  // Tables
  table({ children }) {
    return (
      <div className="my-3 overflow-x-auto rounded-lg border border-border/50">
        <table className="w-full text-sm">{children}</table>
      </div>
    );
  },
  thead({ children }) {
    return <thead>{children}</thead>;
  },
  tbody({ children }) {
    return <tbody>{children}</tbody>;
  },
  tr({ children }) {
    return (
      <tr className="border-b border-border/30 last:border-0">{children}</tr>
    );
  },
  th({ children }) {
    return (
      <th className="px-3 py-2 text-left text-xs font-semibold text-muted-foreground border-b border-border/50 bg-muted/30">
        {children}
      </th>
    );
  },
  td({ children }) {
    return <td className="px-3 py-2 text-foreground/90">{children}</td>;
  },

  // Blockquote
  blockquote({ children }) {
    return (
      <blockquote className="border-l-2 border-border/50 pl-3 my-2 text-muted-foreground/80 italic">
        {children}
      </blockquote>
    );
  },

  // Links
  a({ href, children }) {
    return (
      <a
        href={href}
        className="text-[#FF6B2B] underline underline-offset-2 hover:text-[#FF6B2B]/80"
        target="_blank"
        rel="noopener noreferrer"
      >
        {children}
      </a>
    );
  },
};

export const MarkdownRenderer = memo(function MarkdownRenderer({
  text,
}: {
  text: string;
}) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
      {text}
    </ReactMarkdown>
  );
});

/** @deprecated Use MarkdownRenderer component instead */
export function renderMarkdown(text: string) {
  return <MarkdownRenderer text={text} />;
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
      <div>
        <MarkdownRenderer text={text} />
      </div>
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
