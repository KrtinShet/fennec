"use client";

import { useState } from "react";
import type { DecompositionStrategy } from "@/lib/types";
import { Card, Button, Pill } from "@/components/ui";

interface IntentFormProps {
  onSubmit: (intent: string, strategy: DecompositionStrategy) => void;
  loading?: boolean;
  defaultIntent?: string;
}

const strategies: { value: DecompositionStrategy; label: string; desc: string }[] = [
  { value: "auto", label: "Auto", desc: "AI decides best split" },
  { value: "parallel", label: "Parallel", desc: "Maximize concurrency" },
  { value: "sequential", label: "Sequential", desc: "Dependency chain" },
];

export function IntentForm({ onSubmit, loading = false, defaultIntent = "" }: IntentFormProps) {
  const [intent, setIntent] = useState(defaultIntent);
  const [strategy, setStrategy] = useState<DecompositionStrategy>("auto");

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-2 text-center">
        <h2 className="text-lg font-semibold text-cream-100">Decompose Intent</h2>
        <p className="text-sm text-cream-500">
          Describe what you want to build. An agent will explore the codebase and produce a parallelizable task plan.
        </p>
      </div>

      <Card className="space-y-4 px-5 py-5">
        <div>
          <label htmlFor="intent" className="block text-xs font-medium text-cream-400 mb-1.5">
            Intent
          </label>
          <textarea
            id="intent"
            rows={4}
            value={intent}
            onChange={(e) => setIntent(e.target.value)}
            placeholder="e.g. Add user authentication with JWT tokens, login/register endpoints, and middleware..."
            className="w-full resize-none rounded-lg border border-charcoal-50/30 bg-charcoal-300/50 px-3 py-2.5 text-sm text-cream-200 placeholder:text-cream-500/40 focus:border-teal-500/50 focus:outline-none focus:ring-1 focus:ring-teal-500/30 transition-colors"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-cream-400 mb-1.5">Strategy</label>
          <div className="flex items-center gap-2">
            {strategies.map((s) => (
              <Pill
                key={s.value}
                active={strategy === s.value}
                onClick={() => setStrategy(s.value)}
              >
                {s.label}
              </Pill>
            ))}
          </div>
          <p className="mt-1.5 text-[11px] text-cream-500/50">
            {strategies.find((s) => s.value === strategy)?.desc}
          </p>
        </div>

        <div className="flex justify-end pt-1">
          <Button
            onClick={() => onSubmit(intent.trim(), strategy)}
            disabled={!intent.trim() || loading}
          >
            {loading ? "Starting..." : "Decompose"}
          </Button>
        </div>
      </Card>
    </div>
  );
}
