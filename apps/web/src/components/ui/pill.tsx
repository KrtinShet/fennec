import type { ReactNode } from "react";

interface PillProps {
  active?: boolean;
  onClick?: () => void;
  children: ReactNode;
}

export function Pill({ active = false, onClick, children }: PillProps) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all duration-150 ${
        active
          ? "bg-teal-500/20 text-teal-300 border border-teal-500/30"
          : "bg-charcoal-50/30 text-cream-500 border border-transparent hover:bg-charcoal-50/50 hover:text-cream-300"
      }`}
    >
      {children}
    </button>
  );
}
