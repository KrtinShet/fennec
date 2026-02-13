"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { ClipboardList, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { RequirementSummary, RequirementItem } from "@/types/chat";

const priorityConfig = {
  critical: {
    label: "Critical",
    className: "bg-red-500/10 text-red-400 border-red-500/20",
  },
  high: {
    label: "High",
    className: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  },
  medium: {
    label: "Medium",
    className: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  },
  low: {
    label: "Low",
    className: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  },
};

function RequirementRow({ item }: { item: RequirementItem }) {
  const [checked, setChecked] = useState(false);
  const priority = item.priority ? priorityConfig[item.priority] : null;

  return (
    <button
      onClick={() => setChecked(!checked)}
      className="flex items-start gap-3 w-full text-left px-3 py-2 rounded-lg transition-colors hover:bg-accent/20 group"
    >
      <div
        className={cn(
          "mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border transition-all duration-200",
          checked
            ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-400"
            : "border-muted-foreground/25 bg-white/[0.02] group-hover:border-muted-foreground/40",
        )}
      >
        {checked && <Check className="h-3 w-3" />}
      </div>
      <div className="flex-1 min-w-0">
        <span
          className={cn(
            "text-[13px] leading-relaxed transition-all duration-200",
            checked && "line-through text-muted-foreground/50",
          )}
        >
          {item.text}
        </span>
      </div>
      {priority && (
        <Badge
          variant="outline"
          className={cn(
            "text-[10px] px-1.5 py-0 font-medium shrink-0",
            priority.className,
          )}
        >
          {priority.label}
        </Badge>
      )}
    </button>
  );
}

interface RequirementSummaryCardProps {
  data: RequirementSummary;
}

export function RequirementSummaryCard({ data }: RequirementSummaryCardProps) {
  return (
    <div className="my-3 w-full rounded-2xl border border-blue-500/15 overflow-hidden bg-gradient-to-br from-card/80 to-card/60 backdrop-blur-sm shadow-sm">
      <div className="absolute inset-0 rounded-2xl pointer-events-none bg-gradient-to-br from-white/[0.03] to-transparent" />

      {/* Header */}
      <div className="relative px-4 pt-4 pb-3 border-b border-border/30">
        <div className="flex items-center gap-2 mb-1.5">
          <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-blue-500/10">
            <ClipboardList className="h-3.5 w-3.5 text-blue-400" />
          </div>
          <Badge
            variant="outline"
            className="text-[11px] font-medium border-blue-500/20 bg-blue-500/5 text-blue-400"
          >
            Requirements
          </Badge>
          <span className="text-[11px] text-muted-foreground/50 font-medium">
            {data.requirements.length} items
          </span>
        </div>
        <p className="text-sm font-medium text-foreground">{data.title}</p>
        <p className="text-xs text-muted-foreground/60 mt-0.5">
          Extracted from: {data.source}
        </p>
      </div>

      {/* Requirements list */}
      <div className="relative px-1 py-2 space-y-0.5">
        {data.requirements.map((req) => (
          <RequirementRow key={req.id} item={req} />
        ))}
      </div>
    </div>
  );
}
