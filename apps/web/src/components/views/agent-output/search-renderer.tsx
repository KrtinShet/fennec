"use client";

import type { ParsedMessage } from "@/lib/types";

interface SearchRendererProps {
  message: ParsedMessage;
}

interface FileMatch {
  path: string;
  lines: string[];
}

function parseSearchResults(content: string): FileMatch[] {
  const results: FileMatch[] = [];
  const lines = content.split("\n").filter(Boolean);

  for (const line of lines) {
    // Lines with ":" separating path from content (e.g., "src/foo.ts:42:  code here")
    const colonMatch = line.match(/^([^:]+\.[a-zA-Z0-9]+):(\d+:)?(.*)$/);
    if (colonMatch) {
      const path = colonMatch[1]!;
      const matchLine = (colonMatch[3] ?? "").trim();
      const existing = results.find((r) => r.path === path);
      if (existing) {
        if (matchLine) existing.lines.push(matchLine);
      } else {
        results.push({ path, lines: matchLine ? [matchLine] : [] });
      }
    } else if (line.match(/\.[a-zA-Z0-9]+$/)) {
      // Plain file path
      results.push({ path: line.trim(), lines: [] });
    }
  }

  return results;
}

export function SearchRenderer({ message }: SearchRendererProps) {
  const pattern = (message.toolInput?.["pattern"] as string | undefined) ?? "";

  if (message.type === "tool_use") {
    return (
      <div className="rounded-lg border border-border-default overflow-hidden">
        <div className="flex items-center gap-2 bg-bg-sunken px-3 py-1.5">
          <svg className="h-3.5 w-3.5 shrink-0 text-text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
          </svg>
          <span className="truncate font-mono text-[11px] text-text-secondary">{pattern}</span>
        </div>
      </div>
    );
  }

  // tool_result: show matched files
  const matches = parseSearchResults(message.content);

  if (matches.length === 0) {
    return (
      <div className="rounded-lg border border-border-default px-3 py-2 text-[11px] text-text-muted/50">
        No matches found
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-border-default overflow-hidden">
      <div className="flex items-center gap-2 bg-bg-sunken px-3 py-1.5">
        <svg className="h-3.5 w-3.5 shrink-0 text-text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
        </svg>
        <span className="text-[11px] text-text-secondary">{matches.length} file{matches.length !== 1 ? "s" : ""} matched</span>
      </div>
      <div className="max-h-[200px] overflow-auto divide-y divide-border-subtle">
        {matches.map((match, i) => (
          <div key={i} className="px-3 py-1.5">
            <div className="flex items-center gap-2">
              <svg className="h-3 w-3 shrink-0 text-text-muted/40" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
              </svg>
              <span className="truncate font-mono text-[11px] text-text-secondary">{match.path}</span>
            </div>
            {match.lines.length > 0 && (
              <pre className="mt-1 ml-5 font-mono text-[10px] text-text-muted/50 leading-[1.5]">
                {match.lines.slice(0, 5).map((line, j) => (
                  <div key={j} className="truncate">{line}</div>
                ))}
                {match.lines.length > 5 && (
                  <div className="text-text-muted/30 italic">... {match.lines.length - 5} more</div>
                )}
              </pre>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
