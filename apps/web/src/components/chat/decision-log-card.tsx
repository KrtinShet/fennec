"use client";

import { Badge } from "@/components/ui/badge";
import { Scale } from "lucide-react";
import type { DecisionLog, DecisionEntry } from "@/types/chat";

function DecisionRow({
  entry,
  index,
}: {
  entry: DecisionEntry;
  index: number;
}) {
  return (
    <div className="flex gap-3 px-4 py-2.5 group">
      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-500/10 text-amber-400 mt-0.5">
        <span className="text-[10px] font-bold">{index + 1}</span>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[13px] font-medium text-foreground leading-relaxed">
          {entry.decision}
        </p>
        {entry.rationale && (
          <p className="text-xs text-muted-foreground/60 mt-0.5 leading-relaxed">
            {entry.rationale}
          </p>
        )}
      </div>
    </div>
  );
}

interface DecisionLogCardProps {
  data: DecisionLog;
}

export function DecisionLogCard({ data }: DecisionLogCardProps) {
  return (
    <div className="my-3 w-full rounded-2xl border border-amber-500/15 overflow-hidden bg-gradient-to-br from-card/80 to-card/60 backdrop-blur-sm shadow-sm">
      <div className="absolute inset-0 rounded-2xl pointer-events-none bg-gradient-to-br from-white/[0.03] to-transparent" />

      {/* Header */}
      <div className="relative px-4 pt-4 pb-3 border-b border-border/30">
        <div className="flex items-center gap-2 mb-1.5">
          <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-500/10">
            <Scale className="h-3.5 w-3.5 text-amber-400" />
          </div>
          <Badge
            variant="outline"
            className="text-[11px] font-medium border-amber-500/20 bg-amber-500/5 text-amber-400"
          >
            Decision Log
          </Badge>
          <span className="text-[11px] text-muted-foreground/50 font-medium">
            {data.decisions.length}{" "}
            {data.decisions.length === 1 ? "decision" : "decisions"}
          </span>
        </div>
        <p className="text-sm font-medium text-foreground">{data.title}</p>
      </div>

      {/* Decisions list */}
      <div className="relative py-2 divide-y divide-border/20">
        {data.decisions.map((entry, i) => (
          <DecisionRow key={entry.id} entry={entry} index={i} />
        ))}
      </div>
    </div>
  );
}
