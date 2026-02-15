"use client";

import { cn } from "@/lib/utils";

// ─── Types ────────────────────────────────────────────────────────────────────

interface MessageTimestampProps {
  timestamp?: string;
  /** Alias for timestamp */
  date?: string;
  className?: string;
}

interface DateDividerProps {
  date: string;
  className?: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getRelativeTime(dateStr: string): string {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diffMs = now - then;
  const diffSec = Math.floor(diffMs / 1000);

  if (diffSec < 60) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;

  // Beyond 24h, use absolute
  return new Date(dateStr).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDateLabel(dateStr: string): string {
  const d = new Date(dateStr);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const msgDate = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diffDays = Math.floor(
    (today.getTime() - msgDate.getTime()) / (1000 * 60 * 60 * 24),
  );

  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) {
    return d.toLocaleDateString(undefined, { weekday: "long" });
  }
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: now.getFullYear() !== d.getFullYear() ? "numeric" : undefined,
  });
}

// ─── Components ───────────────────────────────────────────────────────────────

export function MessageTimestamp({
  timestamp,
  date,
  className,
}: MessageTimestampProps) {
  const value = timestamp ?? date ?? "";
  return (
    <span
      className={cn("text-[10px] text-muted-foreground/30", className)}
      title={value ? new Date(value).toLocaleString() : ""}
    >
      {value ? getRelativeTime(value) : ""}
    </span>
  );
}

export function DateDivider({ date, className }: DateDividerProps) {
  const label = formatDateLabel(date);
  return (
    <div className={cn("flex items-center gap-3 px-4 py-3", className)}>
      <div className="flex-1 h-px bg-border/30" />
      <span className="text-[11px] font-medium text-muted-foreground/50 uppercase tracking-wider">
        {label}
      </span>
      <div className="flex-1 h-px bg-border/30" />
    </div>
  );
}
