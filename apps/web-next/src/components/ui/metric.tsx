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
    default: "text-cream-50",
  };

  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11px] font-medium uppercase tracking-wider text-cream-500">{label}</span>
      <div className="flex items-baseline gap-2">
        {icon && <span className="text-cream-400">{icon}</span>}
        <span className={`text-2xl font-semibold tabular-nums ${accentColor[accent]}`}>
          {value}
        </span>
        {sub && <span className="text-xs text-cream-500">{sub}</span>}
      </div>
    </div>
  );
}
