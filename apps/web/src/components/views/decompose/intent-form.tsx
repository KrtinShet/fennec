"use client";

import { useState } from "react";
import type { DecompositionStrategy } from "@/lib/types";
import { Card, Button } from "@/components/ui";

interface IntentFormProps {
  onSubmit: (intent: string, strategy: DecompositionStrategy) => void;
  loading?: boolean;
  defaultIntent?: string;
}

const strategies: { value: DecompositionStrategy; label: string; desc: string; icon: string }[] = [
  { value: "auto", label: "Auto", desc: "AI decides the optimal split", icon: "sparkle" },
  { value: "parallel", label: "Parallel", desc: "Maximize concurrent agents", icon: "grid" },
  { value: "sequential", label: "Sequential", desc: "Ordered dependency chain", icon: "list" },
];

function StrategyIcon({ icon, className }: { icon: string; className?: string }) {
  const cls = className ?? "h-4 w-4";
  switch (icon) {
    case "sparkle":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
        </svg>
      );
    case "grid":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="7" height="7" />
          <rect x="14" y="3" width="7" height="7" />
          <rect x="3" y="14" width="7" height="7" />
          <rect x="14" y="14" width="7" height="7" />
        </svg>
      );
    case "list":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <line x1="8" y1="6" x2="21" y2="6" />
          <line x1="8" y1="12" x2="21" y2="12" />
          <line x1="8" y1="18" x2="21" y2="18" />
          <line x1="3" y1="6" x2="3.01" y2="6" />
          <line x1="3" y1="12" x2="3.01" y2="12" />
          <line x1="3" y1="18" x2="3.01" y2="18" />
        </svg>
      );
    default:
      return null;
  }
}

export function IntentForm({ onSubmit, loading = false, defaultIntent = "" }: IntentFormProps) {
  const [intent, setIntent] = useState(defaultIntent);
  const [strategy, setStrategy] = useState<DecompositionStrategy>("auto");

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Hero */}
      <div className="space-y-2 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-500/10 ring-1 ring-teal-500/20">
          <svg className="h-6 w-6 text-teal-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
          </svg>
        </div>
        <h2 className="text-lg font-semibold text-text-primary">What do you want to build?</h2>
        <p className="text-sm text-text-muted">
          Describe your intent. An agent will explore your codebase and produce a parallelizable task plan.
        </p>
      </div>

      <Card className="space-y-5 px-5 py-5">
        {/* Intent textarea */}
        <div>
          <label htmlFor="intent" className="mb-1.5 flex items-center gap-2 text-xs font-medium text-text-secondary">
            <svg className="h-3.5 w-3.5 text-text-muted/40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
            </svg>
            Intent
          </label>
          <textarea
            id="intent"
            rows={5}
            value={intent}
            onChange={(e) => setIntent(e.target.value)}
            placeholder="e.g. Add user authentication with JWT tokens, login/register endpoints, and protected route middleware..."
            className="w-full resize-none rounded-lg border border-border-default bg-bg-surface/50 px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted/30 focus:border-teal-500/50 focus:outline-none focus:ring-1 focus:ring-teal-500/20 transition-all"
            autoFocus
          />
          <p className="mt-1 text-[10px] text-text-muted/30">Be specific about what you want. The more detail, the better the task decomposition.</p>
        </div>

        {/* Strategy selector */}
        <div>
          <label className="mb-2 flex items-center gap-2 text-xs font-medium text-text-secondary">
            <svg className="h-3.5 w-3.5 text-text-muted/40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
            Strategy
          </label>
          <div className="grid grid-cols-3 gap-2">
            {strategies.map((s) => (
              <button
                key={s.value}
                onClick={() => setStrategy(s.value)}
                className={`flex flex-col items-center gap-1.5 rounded-lg border px-3 py-3 transition-all ${
                  strategy === s.value
                    ? "border-teal-500/40 bg-teal-500/10 text-teal-400"
                    : "border-border-default text-text-muted hover:border-border-default hover:text-text-secondary"
                }`}
              >
                <StrategyIcon icon={s.icon} className={`h-5 w-5 ${strategy === s.value ? "text-teal-400" : "text-text-muted/40"}`} />
                <span className="text-xs font-medium">{s.label}</span>
                <span className="text-[10px] text-text-muted/40 leading-tight text-center">{s.desc}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Submit */}
        <div className="flex justify-end pt-1">
          <Button
            onClick={() => onSubmit(intent.trim(), strategy)}
            disabled={!intent.trim() || loading}
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <svg className="h-3.5 w-3.5 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                </svg>
                Starting...
              </span>
            ) : (
              "Decompose"
            )}
          </Button>
        </div>
      </Card>
    </div>
  );
}
