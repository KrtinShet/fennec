"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { ComplexityLevel } from "@/lib/types";

const COMPLEXITY_CONFIG: Record<ComplexityLevel, { label: string; color: string; bg: string }> = {
  trivial: { label: "Trivial", color: "text-green-300", bg: "bg-green-500/15 border-green-500/30" },
  simple: { label: "Simple", color: "text-blue-300", bg: "bg-blue-500/15 border-blue-500/30" },
  standard: { label: "Standard", color: "text-amber-300", bg: "bg-amber-500/15 border-amber-500/30" },
  critical: { label: "Critical", color: "text-fennec-red-300", bg: "bg-fennec-red-500/15 border-fennec-red-500/30" },
};

const LEVELS: ComplexityLevel[] = ["trivial", "simple", "standard", "critical"];

interface ComplexityBadgeProps {
  threadId: string;
  level: ComplexityLevel;
  confidence?: number;
}

export function ComplexityBadge({ threadId, level, confidence }: ComplexityBadgeProps) {
  const [showOverride, setShowOverride] = useState(false);
  const queryClient = useQueryClient();

  const override = useMutation({
    mutationFn: (newLevel: ComplexityLevel) =>
      api.chat.classify(threadId, "", newLevel),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["chat", "thread", threadId] });
      setShowOverride(false);
    },
  });

  const config = COMPLEXITY_CONFIG[level];

  return (
    <div className="relative inline-flex items-center gap-1 animate-fade-in">
      <button
        onClick={() => setShowOverride((s) => !s)}
        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors ${config.bg} ${config.color} hover:opacity-80`}
        title={`Complexity: ${config.label}${confidence ? ` (${Math.round(confidence * 100)}% confidence)` : ""}. Click to override.`}
      >
        {config.label}
      </button>

      {showOverride && (
        <div className="absolute top-full left-0 z-10 mt-1 flex gap-1 rounded-lg border border-charcoal-50/20 bg-charcoal-300 p-1.5 shadow-lg shadow-black/30 animate-fade-in">
          {LEVELS.filter((l) => l !== level).map((l) => {
            const c = COMPLEXITY_CONFIG[l];
            return (
              <button
                key={l}
                onClick={() => override.mutate(l)}
                disabled={override.isPending}
                className={`rounded-full border px-2 py-0.5 text-[10px] font-medium transition-colors ${c.bg} ${c.color} hover:opacity-80`}
              >
                {c.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
