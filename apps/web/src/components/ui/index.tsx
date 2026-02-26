import { type ReactNode, type ButtonHTMLAttributes, type HTMLAttributes, forwardRef } from "react";

/* ─── Card ──────────────────────────────────────────────── */

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "glass" | "outlined";
  hover?: boolean;
  children: ReactNode;
}

export function Card({ variant = "default", hover = false, children, className = "", ...props }: CardProps) {
  const base = "rounded-xl transition-all duration-200";
  const variants = {
    default: "bg-charcoal-200 border border-charcoal-50/30",
    glass: "glass",
    outlined: "border border-charcoal-50/50 bg-transparent",
  };
  const hoverClass = hover
    ? "hover:border-charcoal-50/60 hover:bg-charcoal-100 hover:shadow-lg hover:shadow-black/20 cursor-pointer"
    : "";

  return (
    <div className={`${base} ${variants[variant]} ${hoverClass} ${className}`} {...props}>
      {children}
    </div>
  );
}

/* ─── Badge ─────────────────────────────────────────────── */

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
    default: "bg-charcoal-50/80 text-cream-300",
    red: "bg-fennec-red-900/60 text-fennec-red-300 border border-fennec-red-700/30",
    teal: "bg-teal-900/60 text-teal-300 border border-teal-700/30",
    muted: "bg-charcoal-50/40 text-cream-500",
    outline: "bg-transparent border border-charcoal-50/60 text-cream-400",
  };

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full font-medium ${sizeClass} ${variants[variant]}`}>
      {dot && (
        <span className={`inline-block h-1.5 w-1.5 rounded-full ${
          variant === "red" ? "bg-fennec-red-400" :
          variant === "teal" ? "bg-teal-400" :
          "bg-cream-400"
        } ${pulse ? "animate-pulse-dot" : ""}`} />
      )}
      {children}
    </span>
  );
}

/* ─── Button ────────────────────────────────────────────── */

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  children: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = "primary", size = "md", children, className = "", ...props }, ref) => {
    const base = "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-all duration-150 active:scale-[0.97] disabled:opacity-40 disabled:pointer-events-none";
    const sizes = {
      sm: "px-3 py-1.5 text-xs",
      md: "px-4 py-2 text-sm",
      lg: "px-5 py-2.5 text-sm",
    };
    const variants = {
      primary: "bg-fennec-red-500 text-white hover:bg-fennec-red-600 shadow-lg shadow-fennec-red-500/20",
      secondary: "bg-teal-500/15 text-teal-300 hover:bg-teal-500/25 border border-teal-500/20",
      ghost: "text-cream-400 hover:text-cream-200 hover:bg-charcoal-50/40",
      danger: "bg-fennec-red-900/40 text-fennec-red-300 hover:bg-fennec-red-900/60 border border-fennec-red-700/30",
    };

    return (
      <button ref={ref} className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} {...props}>
        {children}
      </button>
    );
  },
);
Button.displayName = "Button";

/* ─── Pill (filter chips) ───────────────────────────────── */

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

/* ─── Metric ────────────────────────────────────────────── */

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
        <span className={`text-2xl font-semibold tabular-nums animate-count-up ${accentColor[accent]}`}>
          {value}
        </span>
        {sub && <span className="text-xs text-cream-500">{sub}</span>}
      </div>
    </div>
  );
}

/* ─── Empty State ───────────────────────────────────────── */

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      {icon && <div className="mb-4 text-cream-500/40">{icon}</div>}
      <h3 className="text-sm font-medium text-cream-300">{title}</h3>
      {description && <p className="mt-1 text-xs text-cream-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/* ─── Section Header ────────────────────────────────────── */

interface SectionHeaderProps {
  title: string;
  count?: number;
  action?: ReactNode;
}

export function SectionHeader({ title, count, action }: SectionHeaderProps) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2.5">
        <h2 className="text-sm font-semibold text-cream-200">{title}</h2>
        {count !== undefined && (
          <span className="rounded-full bg-charcoal-50/60 px-2 py-0.5 text-[11px] font-medium tabular-nums text-cream-400">
            {count}
          </span>
        )}
      </div>
      {action}
    </div>
  );
}
