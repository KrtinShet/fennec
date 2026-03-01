"use client";

import { useState, type ReactNode } from "react";

interface CollapsibleBlockProps {
  title: string;
  badge?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
  className?: string;
}

export function CollapsibleBlock({ title, badge, defaultOpen = false, children, className = "" }: CollapsibleBlockProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className={`rounded-lg border border-border-subtle ${className}`}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-text-secondary hover:text-text-primary transition-colors"
      >
        <svg
          className={`h-3.5 w-3.5 shrink-0 text-text-muted transition-transform duration-150 ${open ? "rotate-90" : ""}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="m9 5 7 7-7 7" />
        </svg>
        <span className="flex-1 truncate">{title}</span>
        {badge}
      </button>
      {open && (
        <div className="border-t border-border-subtle px-3 py-2 animate-fade-in">
          {children}
        </div>
      )}
    </div>
  );
}
