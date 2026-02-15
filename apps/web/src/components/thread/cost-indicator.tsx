"use client";

import { cn } from "@/lib/utils";
import { Coins } from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface CostIndicatorProps {
  inputTokens: number;
  outputTokens: number;
  costUsd?: number;
  className?: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatTokens(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

function formatCost(usd: number): string {
  if (usd < 0.01) return `$${usd.toFixed(4)}`;
  if (usd < 1) return `$${usd.toFixed(3)}`;
  return `$${usd.toFixed(2)}`;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function CostIndicator({
  inputTokens,
  outputTokens,
  costUsd,
  className,
}: CostIndicatorProps) {
  return (
    <div
      className={cn(
        "flex items-center gap-1.5 text-[10px] text-muted-foreground/30",
        className,
      )}
    >
      <Coins className="h-2.5 w-2.5" />
      <span>
        {formatTokens(inputTokens)}↑ {formatTokens(outputTokens)}↓
      </span>
      {costUsd != null && (
        <>
          <span className="text-border/40">·</span>
          <span>{formatCost(costUsd)}</span>
        </>
      )}
    </div>
  );
}
