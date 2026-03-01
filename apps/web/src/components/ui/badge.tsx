import type { ReactNode } from "react";

interface BadgeProps {
  variant?: "default" | "red" | "teal" | "muted" | "outline";
  size?: "sm" | "md";
  dot?: boolean;
  pulse?: boolean;
  children: ReactNode;
}

export function Badge({ variant = "default", size = "sm", dot = false, pulse = false, children }: BadgeProps) {
  const sizeClass = size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs";
  const variants = {
    default: "bg-bg-elevated text-text-secondary",
    red: "bg-red-100 text-red-700 border border-red-200 dark:bg-fennec-red-900/60 dark:text-fennec-red-300 dark:border-fennec-red-700/30",
    teal: "bg-teal-100 text-teal-700 border border-teal-200 dark:bg-teal-900/60 dark:text-teal-300 dark:border-teal-700/30",
    muted: "bg-bg-sunken text-text-muted",
    outline: "bg-transparent border border-border-default text-text-secondary",
  };

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full font-medium ${sizeClass} ${variants[variant]}`}>
      {dot && (
        <span className={`inline-block h-1.5 w-1.5 rounded-full ${
          variant === "red" ? "bg-red-500 dark:bg-fennec-red-400" :
          variant === "teal" ? "bg-teal-500 dark:bg-teal-400" :
          "bg-text-secondary"
        } ${pulse ? "animate-pulse-dot" : ""}`} />
      )}
      {children}
    </span>
  );
}
