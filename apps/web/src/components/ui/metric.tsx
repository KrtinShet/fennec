import type { ReactNode } from "react";

interface MetricProps {
  label: string;
  value: string | number;
  sub?: string;
  accent?: "red" | "teal" | "default";
  icon?: ReactNode;
}

export function Metric({ label, value, sub, accent = "default", icon }: MetricProps) {
  const accentColor = {
    red: "text-fennec-red-400",
    teal: "text-teal-400",
    default: "text-text-primary",
  };

  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11px] font-medium uppercase tracking-wider text-text-muted">{label}</span>
      <div className="flex items-baseline gap-2">
        {icon && <span className="text-text-secondary">{icon}</span>}
        <span className={`text-2xl font-semibold tabular-nums ${accentColor[accent]}`}>
          {value}
        </span>
        {sub && <span className="text-xs text-text-muted">{sub}</span>}
      </div>
    </div>
  );
}
