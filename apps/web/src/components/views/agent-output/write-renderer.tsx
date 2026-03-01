"use client";

import type { ParsedMessage } from "@/lib/types";

interface WriteRendererProps {
  message: ParsedMessage;
}

const MAX_PREVIEW_LINES = 50;

export function WriteRenderer({ message }: WriteRendererProps) {
  const filePath = message.filePath ?? (message.toolInput?.["file_path"] as string | undefined) ?? "unknown";
  const content = (message.toolInput?.["content"] as string | undefined) ?? message.content ?? "";
  const lines = content.split("\n");
  const truncated = lines.length > MAX_PREVIEW_LINES;
  const displayLines = truncated ? lines.slice(0, MAX_PREVIEW_LINES) : lines;

  return (
    <div className="rounded-lg border border-border-default overflow-hidden">
      {/* File path header */}
      <div className="flex items-center gap-2 bg-bg-sunken px-3 py-1.5">
        <svg className="h-3.5 w-3.5 shrink-0 text-teal-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
        </svg>
        <span className="truncate font-mono text-[11px] text-text-secondary">{filePath}</span>
        <span className="ml-auto text-[10px] text-text-muted/40">{lines.length} lines</span>
      </div>

      {/* Content preview */}
      <pre className="max-h-[200px] overflow-auto px-3 py-2 font-mono text-[11px] text-text-muted/70 leading-[1.6]">
        {displayLines.map((line, i) => (
          <div key={i} className="flex">
            <span className="mr-3 inline-block w-8 select-none text-right text-text-muted/30">{i + 1}</span>
            <span className="flex-1 whitespace-pre-wrap break-all">{line}</span>
          </div>
        ))}
        {truncated && (
          <div className="mt-1 text-text-muted/40 italic">
            ... {lines.length - MAX_PREVIEW_LINES} more lines
          </div>
        )}
      </pre>
    </div>
  );
}
