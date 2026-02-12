interface CostBreakdownProps {
  workerUsd: number;
  brainUsd: number;
}

export function CostBreakdown({ workerUsd, brainUsd }: CostBreakdownProps) {
  const total = workerUsd + brainUsd;
  const workerPct = total > 0 ? (workerUsd / total) * 100 : 0;
  const brainPct = total > 0 ? (brainUsd / total) * 100 : 0;

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs">
            <span className="flex items-center gap-2">
              <span className="inline-block h-2.5 w-2.5 rounded-sm bg-primary" />
              <span className="text-muted-foreground">Worker</span>
            </span>
            <span className="font-medium tabular-nums">
              ${workerUsd.toFixed(2)} ({workerPct.toFixed(1)}%)
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full bg-primary transition-all duration-700 ease-out"
              style={{ width: `${workerPct}%` }}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs">
            <span className="flex items-center gap-2">
              <span className="inline-block h-2.5 w-2.5 rounded-sm bg-muted-foreground/40" />
              <span className="text-muted-foreground">Brain</span>
            </span>
            <span className="font-medium tabular-nums">
              ${brainUsd.toFixed(2)} ({brainPct.toFixed(1)}%)
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full bg-muted-foreground/40 transition-all duration-700 ease-out"
              style={{ width: `${brainPct}%` }}
            />
          </div>
        </div>
      </div>

      <div className="flex justify-between text-xs font-medium pt-3 border-t border-border/50 tabular-nums">
        <span className="text-muted-foreground">Total</span>
        <span>${total.toFixed(2)}</span>
      </div>
    </div>
  );
}
