"use client";

import { cn } from "@/lib/utils";
import { CopyButton } from "./copy-button";

interface CodeBlockProps {
  code: string;
  language?: string;
  className?: string;
}

export function CodeBlock({ code, language, className }: CodeBlockProps) {
  return (
    <div
      className={cn(
        "group relative my-2 rounded-lg border border-border/20 bg-[#0d1117] overflow-hidden",
        className,
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border/10 px-3 py-1.5">
        <span className="text-[10px] font-mono text-muted-foreground/50 uppercase">
          {language || "text"}
        </span>
        <CopyButton
          text={code}
          className="opacity-0 group-hover:opacity-100 transition-opacity"
        />
      </div>

      {/* Code */}
      <pre className="overflow-x-auto p-3 text-[12px] leading-5">
        <code className="font-mono text-foreground/80">{code}</code>
      </pre>
    </div>
  );
}

// ─── Markdown Content Renderer ──────────────────────────────────────────────

interface MarkdownContentProps {
  content: string;
  className?: string;
}

/**
 * Simple markdown renderer that handles:
 * - Fenced code blocks (```lang ... ```)
 * - Inline code (`code`)
 * - Bold (**text**)
 * - Italic (*text*)
 * - Links [text](url)
 * - Plain text paragraphs
 */
export function MarkdownContent({ content, className }: MarkdownContentProps) {
  const parts = parseMarkdownParts(content);

  return (
    <div className={cn("text-sm", className)}>
      {parts.map((part, i) => {
        if (part.type === "code_block") {
          return (
            <CodeBlock key={i} code={part.content} language={part.language} />
          );
        }
        return (
          <div key={i} className="whitespace-pre-wrap break-words">
            <InlineMarkdown text={part.content} />
          </div>
        );
      })}
    </div>
  );
}

// ─── Parsing ────────────────────────────────────────────────────────────────

type MarkdownPart =
  | { type: "text"; content: string }
  | { type: "code_block"; content: string; language?: string };

function parseMarkdownParts(text: string): MarkdownPart[] {
  const parts: MarkdownPart[] = [];
  const codeBlockRegex = /```(\w*)\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = codeBlockRegex.exec(text)) !== null) {
    // Text before code block
    if (match.index > lastIndex) {
      const textBefore = text.slice(lastIndex, match.index);
      if (textBefore.trim()) {
        parts.push({ type: "text", content: textBefore });
      }
    }

    parts.push({
      type: "code_block",
      content: match[2]!,
      language: match[1] || undefined,
    });

    lastIndex = match.index + match[0].length;
  }

  // Remaining text
  if (lastIndex < text.length) {
    const remaining = text.slice(lastIndex);
    if (remaining.trim()) {
      parts.push({ type: "text", content: remaining });
    }
  }

  if (parts.length === 0) {
    parts.push({ type: "text", content: text });
  }

  return parts;
}

function InlineMarkdown({ text }: { text: string }) {
  // Replace inline code, bold, italic, links
  const segments: React.ReactNode[] = [];
  // Simple regex-based inline parsing
  const inlineRegex =
    /(`[^`]+`)|(\*\*[^*]+\*\*)|(\*[^*]+\*)|\[([^\]]+)\]\(([^)]+)\)/g;
  let lastIdx = 0;
  let inlineMatch: RegExpExecArray | null;

  let key = 0;
  while ((inlineMatch = inlineRegex.exec(text)) !== null) {
    if (inlineMatch.index > lastIdx) {
      segments.push(text.slice(lastIdx, inlineMatch.index));
    }

    if (inlineMatch[1]) {
      // Inline code
      segments.push(
        <code
          key={key++}
          className="rounded bg-muted/50 px-1 py-0.5 text-[12px] font-mono text-[#FF6B2B]"
        >
          {inlineMatch[1].slice(1, -1)}
        </code>,
      );
    } else if (inlineMatch[2]) {
      // Bold
      segments.push(<strong key={key++}>{inlineMatch[2].slice(2, -2)}</strong>);
    } else if (inlineMatch[3]) {
      // Italic
      segments.push(<em key={key++}>{inlineMatch[3].slice(1, -1)}</em>);
    } else if (inlineMatch[4] && inlineMatch[5]) {
      // Link
      segments.push(
        <a
          key={key++}
          href={inlineMatch[5]}
          className="text-[#FF6B2B] underline underline-offset-2 hover:text-[#FF6B2B]/80"
          target="_blank"
          rel="noopener noreferrer"
        >
          {inlineMatch[4]}
        </a>,
      );
    }

    lastIdx = inlineMatch.index + inlineMatch[0].length;
  }

  if (lastIdx < text.length) {
    segments.push(text.slice(lastIdx));
  }

  return <>{segments}</>;
}
