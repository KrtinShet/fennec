"use client";

import { useState } from "react";
import type { ChatMessage } from "@/lib/types";
import { ToolRenderer } from "./tool-renderer";

interface ToolGroupProps {
  messages: ChatMessage[];
}

export function ToolGroup({ messages }: ToolGroupProps) {
  const [expanded, setExpanded] = useState(false);
  const count = messages.length;

  if (count === 0) return null;

  // Single tool call -- render directly, expanded
  if (count === 1) {
    return <ToolRenderer message={messages[0]!} defaultOpen />;
  }

  // Multiple tool calls -- group under "Working..." collapsible
  const lastMessage = messages[count - 1]!;

  return (
    <div className="my-2 animate-fade-in">
      <button
        onClick={() => setExpanded((e) => !e)}
        className="flex w-full items-center gap-2 rounded-lg bg-charcoal-300 border border-charcoal-50/20 px-3 py-2 text-left transition-colors hover:bg-charcoal-200"
      >
        <svg
          className={`h-3 w-3 shrink-0 text-cream-500 transition-transform duration-200 ${expanded ? "rotate-90" : ""}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="m9 5 7 7-7 7" />
        </svg>

        <span className="h-2 w-2 rounded-full bg-teal-400 animate-pulse-dot" />

        <span className="text-xs font-medium text-cream-300">Working...</span>

        <span className="text-[10px] text-cream-500">
          ({count} tool calls)
        </span>
      </button>

      {expanded ? (
        <div className="mt-1 space-y-1 pl-5 animate-fade-in">
          {messages.map((msg, i) => (
            <ToolRenderer
              key={msg.id}
              message={msg}
              defaultOpen={i === count - 1}
            />
          ))}
        </div>
      ) : (
        // Show only the last tool call when collapsed
        <div className="mt-1 pl-5">
          <ToolRenderer message={lastMessage} defaultOpen />
        </div>
      )}
    </div>
  );
}
