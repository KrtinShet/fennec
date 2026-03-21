"use client";

import { Card, Badge, Button } from "@/components/ui";
import { relativeTime } from "@/lib/format";
import type { AttentionItem } from "@/lib/types";

/* ─── Helpers ──────────────────────────────────────────── */

const URGENCY_STYLES: Record<string, { badge: "red" | "teal" | "default"; icon: string }> = {
  critical: { badge: "red", icon: "!" },
  high: { badge: "red", icon: "!" },
  medium: { badge: "default", icon: "?" },
};

const TYPE_LABELS: Record<string, string> = {
  "stuck-agent": "Agent stuck",
  "pending-review": "Pending review",
  "proposal-review": "Proposal review",
  "ci-failed": "CI failed",
  "blocked-task": "Task blocked",
};

/* ─── Component ────────────────────────────────────────── */

interface AttentionQueueProps {
  items: AttentionItem[];
  isLoading: boolean;
  onDismiss?: (id: string) => void;
  onRespond?: (item: AttentionItem) => void;
}

export function AttentionQueue({ items, isLoading, onDismiss, onRespond }: AttentionQueueProps) {
  if (isLoading) {
    return (
      <Card className="px-5 py-4 space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
          Attention Queue
        </h3>
        <div className="space-y-2">
          {[1, 2].map((i) => (
            <div key={i} className="h-12 animate-shimmer rounded-lg bg-bg-sunken" />
          ))}
        </div>
      </Card>
    );
  }

  // Sort by urgency: critical > high > medium
  const sorted = [...items].sort((a, b) => {
    const order: Record<string, number> = { critical: 0, high: 1, medium: 2 };
    return (order[a.urgency] ?? 3) - (order[b.urgency] ?? 3);
  });

  return (
    <Card className="px-5 py-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
          Attention Queue
        </h3>
        {items.length > 0 && (
          <Badge variant="red" dot pulse size="sm">
            {items.length}
          </Badge>
        )}
      </div>

      {sorted.length === 0 ? (
        <div className="py-4 text-center">
          <p className="text-xs text-text-muted/50">All clear -- no items need attention</p>
        </div>
      ) : (
        <div className="space-y-2 stagger-list">
          {sorted.map((item) => {
            const style = URGENCY_STYLES[item.urgency] ?? URGENCY_STYLES["medium"]!;
            const typeLabel = TYPE_LABELS[item.type] ?? item.type;

            return (
              <div
                key={item.id}
                className={`flex items-start gap-3 rounded-lg border px-3 py-2.5 transition-colors ${
                  item.urgency === "critical"
                    ? "border-fennec-red-500/30 bg-fennec-red-900/10"
                    : "border-border-subtle bg-bg-sunken/50"
                }`}
              >
                {/* Icon */}
                <span
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                    item.urgency === "critical" || item.urgency === "high"
                      ? "bg-fennec-red-500/20 text-fennec-red-400"
                      : "bg-amber-500/20 text-amber-400"
                  }`}
                >
                  {style.icon}
                </span>

                {/* Content */}
                <div className="flex-1 min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <Badge variant={style.badge} size="sm">{typeLabel}</Badge>
                    <span className="text-[10px] text-text-muted/50 tabular-nums">
                      {relativeTime(item.timestamp)}
                    </span>
                  </div>
                  <p className="text-xs text-text-primary truncate">{item.title}</p>
                  <p className="text-[11px] text-text-muted truncate">{item.subtitle}</p>
                </div>

                {/* Actions */}
                <div className="flex shrink-0 items-center gap-1.5">
                  {onRespond && (
                    <Button size="sm" variant="secondary" onClick={() => onRespond(item)}>
                      Respond
                    </Button>
                  )}
                  {onDismiss && (
                    <Button size="sm" variant="ghost" onClick={() => onDismiss(item.id)}>
                      Dismiss
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
