"use client";

import { useState } from "react";

function renderMarkdown(md: string): string {
  let html = md;

  // Code blocks (```...```) — must be before inline code
  html = html.replace(/```(\w*)\n([\s\S]*?)```/g, (_m, _lang, code) =>
    `<pre class="bg-bg-surface rounded-lg p-3 my-2 overflow-x-auto text-xs"><code>${escapeHtml(code.trimEnd())}</code></pre>`
  );

  // Inline code
  html = html.replace(/`([^`]+)`/g, '<code class="bg-bg-surface px-1.5 py-0.5 rounded text-xs text-teal-300">$1</code>');

  // Headers
  html = html.replace(/^######\s+(.+)$/gm, '<h6 class="text-xs font-semibold text-text-secondary mt-3 mb-1">$1</h6>');
  html = html.replace(/^#####\s+(.+)$/gm, '<h5 class="text-xs font-semibold text-text-secondary mt-3 mb-1">$1</h5>');
  html = html.replace(/^####\s+(.+)$/gm, '<h4 class="text-sm font-semibold text-text-secondary mt-3 mb-1">$1</h4>');
  html = html.replace(/^###\s+(.+)$/gm, '<h3 class="text-sm font-bold text-text-primary mt-4 mb-1">$1</h3>');
  html = html.replace(/^##\s+(.+)$/gm, '<h2 class="text-base font-bold text-text-primary mt-4 mb-2">$1</h2>');
  html = html.replace(/^#\s+(.+)$/gm, '<h1 class="text-lg font-bold text-text-primary mt-4 mb-2">$1</h1>');

  // Bold & italic
  html = html.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong class="text-text-primary">$1</strong>');
  html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');

  // Links
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" class="text-teal-400 underline" target="_blank" rel="noopener">$1</a>');

  // Unordered lists
  html = html.replace(/^- (.+)$/gm, '<li class="ml-4 list-disc text-text-secondary">$1</li>');
  html = html.replace(/(<li[^>]*>.*<\/li>\n?)+/g, (match) => `<ul class="my-1">${match}</ul>`);

  // Paragraphs — wrap remaining non-tagged lines
  html = html.replace(/^(?!<[a-z])((?!^\s*$).+)$/gm, '<p class="text-text-secondary text-sm leading-relaxed my-1">$1</p>');

  return html;
}

function escapeHtml(str: string): string {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

interface MarkdownEditorProps {
  content: string;
  onChange: (content: string) => void;
  readOnly?: boolean;
}

export function MarkdownEditor({ content, onChange, readOnly = false }: MarkdownEditorProps) {
  const [tab, setTab] = useState<"edit" | "preview">("edit");

  return (
    <div className="flex h-full flex-col">
      {/* Tab bar */}
      <div className="flex gap-1 border-b border-border-default px-3 py-1.5">
        <button
          onClick={() => setTab("edit")}
          className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
            tab === "edit" ? "bg-bg-elevated text-text-primary" : "text-text-muted hover:text-text-secondary"
          }`}
        >
          Edit
        </button>
        <button
          onClick={() => setTab("preview")}
          className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
            tab === "preview" ? "bg-bg-elevated text-text-primary" : "text-text-muted hover:text-text-secondary"
          }`}
        >
          Preview
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden">
        {tab === "edit" ? (
          <textarea
            value={content}
            onChange={(e) => onChange(e.target.value)}
            readOnly={readOnly}
            className="h-full w-full resize-none bg-transparent p-4 font-mono text-sm text-text-secondary placeholder:text-text-muted/40 focus:outline-none"
            placeholder="Write markdown here..."
            spellCheck={false}
          />
        ) : (
          <div
            className="h-full overflow-y-auto p-4"
            dangerouslySetInnerHTML={{ __html: renderMarkdown(content) }}
          />
        )}
      </div>
    </div>
  );
}
