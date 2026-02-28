"use client";

import type { ParsedMessage } from "@/lib/types.js";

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
      <div className="rounded-lg border border-charcoal-50/20 overflow-hidden">
        {/* Command header */}
        <div className="flex items-center gap-2 bg-charcoal-50/10 px-3 py-1.5">
          <span className="font-mono text-[11px] text-cream-500/50 select-none">$</span>
          <span className="truncate font-mono text-[11px] text-cream-300">{command}</span>
        </div>
      </div>
    );
  }

  // tool_result: terminal output
  const output = stripAnsi(message.content);
  return (
    <div className="rounded-lg border border-charcoal-50/20 overflow-hidden">
      {command && (
        <div className="flex items-center gap-2 bg-charcoal-50/10 px-3 py-1.5">
          <span className="font-mono text-[11px] text-cream-500/50 select-none">$</span>
          <span className="truncate font-mono text-[11px] text-cream-300">{command}</span>
        </div>
      )}
      <pre className="max-h-[200px] overflow-auto bg-[#0d0d0d] px-3 py-2 font-mono text-[11px] text-cream-500/60 leading-[1.6] whitespace-pre-wrap break-all">
        {output.slice(0, 3000)}
      </pre>
    </div>
  );
}
