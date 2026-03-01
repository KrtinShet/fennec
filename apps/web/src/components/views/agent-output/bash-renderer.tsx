"use client";

import type { ParsedMessage } from "@/lib/types";

interface BashRendererProps {
  message: ParsedMessage;
}

function stripAnsi(text: string): string {
  // eslint-disable-next-line no-control-regex
  return text.replace(/\x1b\[[0-9;]*m/g, "");
}

export function BashRenderer({ message }: BashRendererProps) {
  const command = message.command ?? (message.toolInput?.["command"] as string | undefined) ?? "";

  if (message.type === "tool_use") {
    return (
      <div className="rounded-lg border border-border-default overflow-hidden">
        {/* Command header */}
        <div className="flex items-center gap-2 bg-bg-sunken px-3 py-1.5">
          <span className="font-mono text-[11px] text-text-muted/50 select-none">$</span>
          <span className="truncate font-mono text-[11px] text-text-secondary">{command}</span>
        </div>
      </div>
    );
  }

  // tool_result: terminal output
  const output = stripAnsi(message.content);
  return (
    <div className="rounded-lg border border-border-default overflow-hidden">
      {command && (
        <div className="flex items-center gap-2 bg-bg-sunken px-3 py-1.5">
          <span className="font-mono text-[11px] text-text-muted/50 select-none">$</span>
          <span className="truncate font-mono text-[11px] text-text-secondary">{command}</span>
        </div>
      )}
      <pre className="max-h-[200px] overflow-auto bg-bg-sunken px-3 py-2 font-mono text-[11px] text-text-muted/60 leading-[1.6] whitespace-pre-wrap break-all">
        {output.slice(0, 3000)}
      </pre>
    </div>
  );
}
