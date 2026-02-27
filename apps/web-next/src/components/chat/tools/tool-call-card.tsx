"use client";

import { useState, type ReactNode } from "react";

interface ToolCallCardProps {
  toolName: string;
  summary: ReactNode;
  icon?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}

export function ToolCallCard({ toolName, summary, icon, defaultOpen = false, children }: ToolCallCardProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="my-1.5 overflow-hidden rounded-lg border border-charcoal-50/20 bg-charcoal-300 transition-all duration-200">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-2 px-3 py-2 text-left transition-colors hover:bg-charcoal-200"
      >
        <svg
          className={`h-3 w-3 shrink-0 text-cream-500 transition-transform duration-200 ${open ? "rotate-90" : ""}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="m9 5 7 7-7 7" />
        </svg>

        {icon && <span className="shrink-0 text-cream-500">{icon}</span>}

        <span className="text-[11px] font-medium text-teal-400">{toolName}</span>

        <span className="flex-1 truncate text-[11px] text-cream-500">
          {summary}
        </span>
      </button>

      {open && (
        <div className="border-t border-charcoal-50/15 animate-fade-in">
          {children}
        </div>
      )}
    </div>
  );
}
