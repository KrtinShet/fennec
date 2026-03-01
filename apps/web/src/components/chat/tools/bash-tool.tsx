"use client";

import { useMemo, useState } from "react";
import AnsiToHtml from "ansi-to-html";
import { ToolCallCard } from "./tool-call-card";

const MAX_LINES = 50;

interface BashToolProps {
  input: Record<string, unknown>;
  output?: string;
  defaultOpen?: boolean;
}

export function BashTool({ input, output, defaultOpen = false }: BashToolProps) {
  const [showAll, setShowAll] = useState(false);
  const command = (input["command"] ?? "") as string;

  const ansiConverter = useMemo(() => new AnsiToHtml({
    fg: "#f6f6f4",
    bg: "transparent",
    newline: true,
  }), []);

  const outputLines = output ? output.split("\n") : [];
  const isTruncated = outputLines.length > MAX_LINES && !showAll;
  const displayOutput = isTruncated ? outputLines.slice(0, MAX_LINES).join("\n") : (output ?? "");
  const htmlOutput = useMemo(() => ansiConverter.toHtml(displayOutput), [ansiConverter, displayOutput]);

  const icon = (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <polyline points="4 17 10 11 4 5" />
      <line x1="12" y1="19" x2="20" y2="19" />
    </svg>
  );

  const summary = (
    <span className="font-mono truncate">$ {command}</span>
  );

  return (
    <ToolCallCard toolName="Bash" summary={summary} icon={icon} defaultOpen={defaultOpen}>
      <div className="max-h-96 overflow-auto bg-bg-sunken p-3">
        <div className="mb-2 flex items-center gap-2 text-xs text-text-muted">
          <span className="text-teal-400">$</span>
          <span className="font-mono text-text-secondary">{command}</span>
        </div>
        {output && (
          <>
            <div
              className="font-mono text-xs leading-relaxed text-text-secondary whitespace-pre-wrap break-all"
              dangerouslySetInnerHTML={{ __html: htmlOutput }}
            />
            {isTruncated && (
              <button
                onClick={() => setShowAll(true)}
                className="mt-2 text-[11px] text-teal-400 hover:text-teal-300 transition-colors"
              >
                Show {outputLines.length - MAX_LINES} more lines...
              </button>
            )}
            {showAll && outputLines.length > MAX_LINES && (
              <button
                onClick={() => setShowAll(false)}
                className="mt-2 text-[11px] text-teal-400 hover:text-teal-300 transition-colors"
              >
                Show less
              </button>
            )}
          </>
        )}
        {!output && (
          <span className="text-xs text-text-muted/50 italic">No output</span>
        )}
      </div>
    </ToolCallCard>
  );
}
