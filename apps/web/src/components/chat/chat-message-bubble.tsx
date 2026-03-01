"use client";

import { type ComponentPropsWithoutRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import type { ChatMessage } from "@/lib/types";
import { usePanelState } from "@/hooks/use-panel";
import { CodeBlock } from "./code-block";
import { MermaidBlock } from "./mermaid-block";
import { ToolRenderer } from "./tools/tool-renderer";

function formatTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

interface ChatMessageBubbleProps {
  message: ChatMessage;
  isLastTool?: boolean;
  isExecution?: boolean;
}

const LONG_CONTENT_THRESHOLD = 50;

export function ChatMessageBubble({ message, isLastTool = false, isExecution = false }: ChatMessageBubbleProps) {
  const isUser = message.role === "user";
  const isSystem = message.role === "system";
  const isToolUse = message.role === "tool_use";
  const isToolResult = message.role === "tool_result";
  const { openPanel } = usePanelState();

  const isLongContent = !isUser && message.content.split("\n").length > LONG_CONTENT_THRESHOLD;

  // Tool messages rendered via ToolRenderer
  if (isToolUse || isToolResult) {
    return <ToolRenderer message={message} defaultOpen={isLastTool} />;
  }

  if (isSystem) {
    return (
      <div className="flex justify-center py-2 animate-fade-in">
        <span className="rounded-full bg-bg-surface px-3 py-1 text-[11px] text-text-muted">
          {message.content}
        </span>
      </div>
    );
  }

  return (
    <div className={`flex gap-3 py-2 animate-fade-in ${isUser ? "flex-row-reverse" : ""}`}>
      {/* Avatar */}
      <div className={`mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
        isUser ? "bg-teal-500/20" : isExecution ? "bg-amber-500/20" : "bg-fennec-red-500/20"
      }`}>
        {isUser ? (
          <span className="text-[10px] font-bold text-teal-400">U</span>
        ) : isExecution ? (
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className="text-amber-400">
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
          </svg>
        ) : (
          <span className="text-[10px] font-bold text-fennec-red-400">F</span>
        )}
      </div>

      {/* Bubble */}
      <div className={`group ${isUser ? "max-w-[75%]" : "max-w-[85%]"}`}>
        {/* Execution label */}
        {isExecution && (
          <span className="mb-1 inline-block rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-amber-400">
            Execution
          </span>
        )}
        <div className={`rounded-xl px-3.5 py-2.5 text-sm leading-relaxed ${
          isUser
            ? "bg-teal-500/15 text-text-primary border border-teal-500/20"
            : isExecution
              ? "bg-bg-surface text-text-primary border border-amber-500/15"
              : "bg-bg-surface text-text-primary border border-border-default"
        }`}>
          <div className="chat-markdown">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              rehypePlugins={[rehypeRaw]}
              components={{
                // eslint-disable-next-line @typescript-eslint/no-unused-vars
                code({ className, children, ref: _ref, ...props }: ComponentPropsWithoutRef<"code"> & { ref?: unknown }) {
                  const match = /language-(\w+)/.exec(className ?? "");
                  const lang = match?.[1] ?? "";
                  const codeStr = String(children).replace(/\n$/, "");

                  // Inline code (no language class, short content)
                  if (!match) {
                    return (
                      <code className="rounded bg-bg-elevated px-1.5 py-0.5 text-xs font-mono text-teal-300" {...props}>
                        {children}
                      </code>
                    );
                  }

                  // Mermaid diagrams
                  if (lang === "mermaid") {
                    return <MermaidBlock chart={codeStr} />;
                  }

                  // Syntax-highlighted code block
                  return <CodeBlock code={codeStr} language={lang} />;
                },
                pre({ children }) {
                  return <>{children}</>;
                },
                a({ href, children }) {
                  return (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-teal-400 underline decoration-teal-400/30 hover:decoration-teal-400/60 transition-colors"
                    >
                      {children}
                    </a>
                  );
                },
                table({ children }) {
                  return (
                    <div className="my-2 overflow-x-auto">
                      <table className="w-full border-collapse text-xs">
                        {children}
                      </table>
                    </div>
                  );
                },
                th({ children }) {
                  return (
                    <th className="border border-border-default bg-bg-surface px-3 py-1.5 text-left font-medium text-text-secondary">
                      {children}
                    </th>
                  );
                },
                td({ children }) {
                  return (
                    <td className="border border-border-default px-3 py-1.5 text-text-secondary">
                      {children}
                    </td>
                  );
                },
                blockquote({ children }) {
                  return (
                    <blockquote className="my-2 border-l-2 border-teal-500/40 pl-3 text-text-secondary italic">
                      {children}
                    </blockquote>
                  );
                },
                ul({ children }) {
                  return <ul className="my-1 list-disc pl-4 space-y-0.5">{children}</ul>;
                },
                ol({ children }) {
                  return <ol className="my-1 list-decimal pl-4 space-y-0.5">{children}</ol>;
                },
                h1({ children }) {
                  return <h1 className="mt-3 mb-1 text-lg font-bold text-text-primary">{children}</h1>;
                },
                h2({ children }) {
                  return <h2 className="mt-3 mb-1 text-base font-semibold text-text-primary">{children}</h2>;
                },
                h3({ children }) {
                  return <h3 className="mt-2 mb-1 text-sm font-semibold text-text-primary">{children}</h3>;
                },
                hr() {
                  return <hr className="my-3 border-border-default" />;
                },
                p({ children }) {
                  return <p className="my-1">{children}</p>;
                },
              }}
            >
              {message.content}
            </ReactMarkdown>
          </div>
          {isLongContent && (
            <button
              onClick={() => openPanel("artifact", {
                content: message.content,
                type: "markdown",
                panelTitle: "Document",
              })}
              className="mt-2 flex items-center gap-1 rounded-md border border-border-default bg-bg-page/60 px-2 py-1 text-[10px] text-text-muted transition-colors hover:text-text-primary hover:border-border-default"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <polyline points="15 3 21 3 21 9" /><line x1="10" y1="14" x2="21" y2="3" />
                <path d="M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5" />
              </svg>
              Open in panel
            </button>
          )}
        </div>
        <span className="mt-1 block text-[10px] text-text-muted/50 opacity-0 transition-opacity group-hover:opacity-100">
          {formatTime(message.createdAt)}
        </span>
      </div>
    </div>
  );
}
