"use client";

import { useEffect, useState } from "react";

const SHORTCUTS = [
  { keys: "g d", description: "Go to Dashboard" },
  { keys: "g p", description: "Go to Projects" },
  { keys: "g c", description: "Go to Chat" },
  { keys: "g t", description: "Go to Terminal" },
  { keys: "g s", description: "Go to Settings" },
  { keys: "g $", description: "Go to Costs" },
  { keys: "\u2318 K", description: "Open command bar" },
  { keys: "?", description: "Show this help" },
  { keys: "Esc", description: "Close modals / panels" },
];

export function KeyboardHelpModal() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function handle() { setOpen(true); }
    document.addEventListener("fennec:show-keyboard-help", handle);
    return () => document.removeEventListener("fennec:show-keyboard-help", handle);
  }, []);

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    if (open) document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-border-default bg-bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border-subtle px-5 py-4">
          <h2 className="text-sm font-semibold text-text-primary">Keyboard Shortcuts</h2>
          <button
            onClick={() => setOpen(false)}
            className="text-text-muted hover:text-text-secondary transition-colors cursor-pointer"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
        <div className="px-5 py-4 space-y-2">
          {SHORTCUTS.map((s) => (
            <div key={s.keys} className="flex items-center justify-between">
              <span className="text-xs text-text-muted">{s.description}</span>
              <kbd className="rounded bg-bg-elevated border border-border-default px-2 py-0.5 font-mono text-[11px] text-text-secondary">
                {s.keys}
              </kbd>
            </div>
          ))}
        </div>
        <div className="border-t border-border-subtle px-5 py-3">
          <p className="text-[11px] text-text-muted/40 text-center">Press Esc or click outside to close</p>
        </div>
      </div>
    </div>
  );
}
