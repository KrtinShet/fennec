"use client";

import { type ComponentPropsWithoutRef, useMemo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import { CodeBlock } from "@/components/chat/code-block";
import { MermaidRenderer } from "./mermaid-renderer";

interface MarkdownRendererProps {
  content: string;
  showToc?: boolean;
}

interface TocEntry {
  level: number;
  text: string;
  id: string;
}

function extractToc(markdown: string): TocEntry[] {
  const entries: TocEntry[] = [];
  const headingRegex = /^(#{1,3})\s+(.+)$/gm;
  let match;
  while ((match = headingRegex.exec(markdown)) !== null) {
    const level = match[1]!.length;
    const text = match[2]!.replace(/[*_`#]/g, "").trim();
    const id = text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    entries.push({ level, text, id });
  }
  return entries;
}

function slugify(text: string): string {
  const raw = typeof text === "string" ? text : String(text);
  return raw.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function MarkdownRenderer({ content, showToc = false }: MarkdownRendererProps) {
  const toc = useMemo(() => showToc ? extractToc(content) : [], [content, showToc]);

  return (
    <div className="flex flex-col gap-4">
      {/* Table of Contents */}
      {toc.length > 3 && (
        <nav className="rounded-lg border border-charcoal-50/15 bg-charcoal-400 p-3">
          <h4 className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-cream-500">Contents</h4>
          <ul className="space-y-1">
            {toc.map((entry) => (
              <li key={entry.id} style={{ paddingLeft: `${(entry.level - 1) * 12}px` }}>
                <a
                  href={`#${entry.id}`}
                  className="text-xs text-cream-400 hover:text-teal-400 transition-colors"
                >
                  {entry.text}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {/* Content */}
      <div className="artifact-markdown text-sm leading-relaxed text-cream-200">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          rehypePlugins={[rehypeRaw]}
          components={{
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            code({ className, children, ref: _ref, ...props }: ComponentPropsWithoutRef<"code"> & { ref?: unknown }) {
              const match = /language-(\w+)/.exec(className ?? "");
              const lang = match?.[1] ?? "";
              const codeStr = String(children).replace(/\n$/, "");

              if (!match) {
                return (
                  <code className="rounded bg-charcoal-500 px-1.5 py-0.5 text-xs font-mono text-teal-300" {...props}>
                    {children}
                  </code>
                );
              }

              if (lang === "mermaid") {
                return <MermaidRenderer chart={codeStr} />;
              }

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
                <div className="my-3 overflow-x-auto rounded-lg border border-charcoal-50/15">
                  <table className="w-full border-collapse text-xs">{children}</table>
                </div>
              );
            },
            th({ children }) {
              return (
                <th className="border border-charcoal-50/20 bg-charcoal-300 px-3 py-2 text-left font-medium text-cream-300">
                  {children}
                </th>
              );
            },
            td({ children }) {
              return (
                <td className="border border-charcoal-50/20 px-3 py-2 text-cream-400">{children}</td>
              );
            },
            blockquote({ children }) {
              return (
                <blockquote className="my-3 border-l-2 border-teal-500/40 pl-3 text-cream-400 italic">
                  {children}
                </blockquote>
              );
            },
            ul({ children }) {
              return <ul className="my-2 list-disc pl-5 space-y-1">{children}</ul>;
            },
            ol({ children }) {
              return <ol className="my-2 list-decimal pl-5 space-y-1">{children}</ol>;
            },
            h1({ children }) {
              const text = String(children);
              return <h1 id={slugify(text)} className="mt-5 mb-2 text-xl font-bold text-cream-100">{children}</h1>;
            },
            h2({ children }) {
              const text = String(children);
              return <h2 id={slugify(text)} className="mt-4 mb-2 text-lg font-semibold text-cream-100">{children}</h2>;
            },
            h3({ children }) {
              const text = String(children);
              return <h3 id={slugify(text)} className="mt-3 mb-1 text-base font-semibold text-cream-200">{children}</h3>;
            },
            hr() {
              return <hr className="my-4 border-charcoal-50/20" />;
            },
            p({ children }) {
              return <p className="my-2">{children}</p>;
            },
          }}
        >
          {content}
        </ReactMarkdown>
      </div>
    </div>
  );
}
