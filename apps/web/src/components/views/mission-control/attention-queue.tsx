"use client";

import type { AttentionItem } from "@/lib/types";
import { relativeTime } from "@/lib/format";

const TYPE_ICONS: Record<AttentionItem["type"], string> = {
  "stuck-agent": "\u26a0",
  "pending-review": "\u2709",
  "proposal-review": "\u2696",
  "ci-failed": "\u2717",
  "blocked-task": "\u29b8",
};

const URGENCY_TEXT: Record<AttentionItem["urgency"], string> = {
  critical: "text-fennec-red-400",
  high: "text-text-primary",
  medium: "text-text-secondary",
};

const URGENCY_BG: Record<AttentionItem["urgency"], string> = {
  critical: "bg-fennec-red-900/40 border-fennec-red-700/30",
  high: "bg-bg-elevated border-border-default",
  medium: "bg-bg-surface border-border-default",
};

interface AttentionQueueProps {
  items: AttentionItem[];
  onItemClick: (item: AttentionItem) => void;
}

export function AttentionQueue({ items, onItemClick }: AttentionQueueProps) {
  if (items.length === 0) return null;

  const criticalCount = items.filter((i) => i.urgency === "critical").length;
  const highCount = items.filter((i) => i.urgency === "high").length;

  return (
    <div className="flex items-center gap-2 overflow-x-auto px-6 py-3 scrollbar-hide" style={{ maxHeight: "64px" }}>
      <div className="flex shrink-0 items-center gap-1.5 rounded-full bg-bg-surface border border-border-default px-3 py-1.5">
        <span className="text-[10px] font-semibold text-text-secondary">{items.length}</span>
        {criticalCount > 0 && (
          <span className="rounded-full bg-fennec-red-500/20 px-1.5 py-0.5 text-[9px] font-bold text-fennec-red-400">
            {criticalCount}
          </span>
        )}
        {highCount > 0 && (
          <span className="rounded-full bg-text-secondary/10 px-1.5 py-0.5 text-[9px] font-bold text-text-secondary">
            {highCount}
          </span>
        )}
      </div>
      {items.map((item) => (
        <button
          key={item.id}
          onClick={() => onItemClick(item)}
          className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition-colors hover:brightness-110 ${URGENCY_BG[item.urgency]}`}
        >
          <span className={URGENCY_TEXT[item.urgency]}>
            {TYPE_ICONS[item.type]}
          </span>
          <span className={`font-medium ${URGENCY_TEXT[item.urgency]}`}>
            {item.title}
          </span>
          <span className="font-mono text-[10px] text-text-muted/50">
            {relativeTime(item.timestamp)}
          </span>
        </button>
      ))}
    </div>
  );
}
