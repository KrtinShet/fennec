import type { ReactNode } from "react";

interface SectionHeaderProps {
  title: string;
  count?: number;
  action?: ReactNode;
}

export function SectionHeader({ title, count, action }: SectionHeaderProps) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2.5">
        <h2 className="text-sm font-semibold text-text-primary">{title}</h2>
        {count !== undefined && (
          <span className="rounded-full bg-bg-elevated px-2 py-0.5 text-[11px] font-medium tabular-nums text-text-secondary">
            {count}
          </span>
        )}
      </div>
      {action}
    </div>
  );
}
