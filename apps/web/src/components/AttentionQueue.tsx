import type { AttentionItem } from "../lib/types.js";
import { relativeTime } from "../lib/format.js";

/* ─── Icons per attention type ─────────────────────────── */

const TYPE_ICONS: Record<AttentionItem["type"], string> = {
  "stuck-agent": "\u26a0",     // warning
  "pending-review": "\u2709",  // envelope
  "proposal-review": "\u2696", // scales
  "ci-failed": "\u2717",       // ballot x
  "blocked-task": "\u29b8",    // circled reverse solidus
};

const URGENCY_TEXT: Record<AttentionItem["urgency"], string> = {
  critical: "text-fennec-red-400",
  high: "text-cream-200",
  medium: "text-cream-400",
};

const URGENCY_BG: Record<AttentionItem["urgency"], string> = {
  critical: "bg-fennec-red-900/40 border-fennec-red-700/30",
  high: "bg-charcoal-100 border-charcoal-50/40",
  medium: "bg-charcoal-200 border-charcoal-50/30",
};

/* ─── AttentionQueue ───────────────────────────────────── */

interface AttentionQueueProps {
  items: AttentionItem[];
  onItemClick: (item: AttentionItem) => void;
}

export function AttentionQueue({ items, onItemClick }: AttentionQueueProps) {
  if (items.length === 0) return null;

  return (
    <div className="flex gap-2 overflow-x-auto px-6 py-3 scrollbar-hide" style={{ maxHeight: "64px" }}>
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
          <span className="font-mono text-[10px] text-cream-500/50">
            {relativeTime(item.timestamp)}
          </span>
        </button>
      ))}
    </div>
  );
}
