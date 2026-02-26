import { type ReactNode, type ButtonHTMLAttributes, type HTMLAttributes, forwardRef, useState } from "react";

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
        <span className={`text-2xl font-semibold tabular-nums ${accentColor[accent]}`}>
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

/* ─── Tabs ──────────────────────────────────────────────── */

interface Tab {
  id: string;
  label: string;
  count?: number;
}

interface TabsProps {
  tabs: Tab[];
  active: string;
  onChange: (id: string) => void;
}

export function Tabs({ tabs, active, onChange }: TabsProps) {
  return (
    <div className="flex items-center gap-1 border-b border-charcoal-50/20">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onChange(tab.id)}
          className={`relative px-4 py-2.5 text-xs font-medium transition-colors ${
            active === tab.id
              ? "text-cream-100"
              : "text-cream-500 hover:text-cream-300"
          }`}
        >
          <span className="flex items-center gap-2">
            {tab.label}
            {tab.count !== undefined && (
              <span className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                active === tab.id
                  ? "bg-teal-500/20 text-teal-300"
                  : "bg-charcoal-50/40 text-cream-500"
              }`}>
                {tab.count}
              </span>
            )}
          </span>
          {active === tab.id && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-teal-500 rounded-full" />
          )}
        </button>
      ))}
    </div>
  );
}

/* ─── ProgressBar ───────────────────────────────────────── */

interface ProgressBarProps {
  value: number; // 0-100
  color?: "teal" | "red" | "default";
  className?: string;
}

export function ProgressBar({ value, color = "teal", className = "" }: ProgressBarProps) {
  const colorClass = {
    teal: "bg-teal-500",
    red: "bg-fennec-red-500",
    default: "bg-cream-400",
  };

  return (
    <div className={`h-1.5 w-full overflow-hidden rounded-full bg-charcoal-50/40 ${className}`}>
      <div
        className={`h-full rounded-full transition-all duration-500 ${colorClass[color]}`}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}

/* ─── StatusDot ─────────────────────────────────────────── */

interface StatusDotProps {
  status: "active" | "idle" | "stuck" | "completed" | "errored" | "pending" | "default";
  pulse?: boolean;
  size?: "sm" | "md";
}

const STATUS_DOT_COLORS: Record<StatusDotProps["status"], string> = {
  active: "bg-teal-400",
  idle: "bg-cream-400",
  stuck: "bg-fennec-red-400",
  completed: "bg-teal-500/60",
  errored: "bg-fennec-red-500",
  pending: "bg-cream-500/50",
  default: "bg-charcoal-50",
};

export function StatusDot({ status, pulse, size = "sm" }: StatusDotProps) {
  const sizeClass = size === "sm" ? "h-2 w-2" : "h-2.5 w-2.5";
  return (
    <span
      className={`inline-block rounded-full ${sizeClass} ${STATUS_DOT_COLORS[status]} ${
        pulse ? "animate-pulse-dot" : ""
      }`}
    />
  );
}

/* ─── Skeleton ──────────────────────────────────────────── */

interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className = "" }: SkeletonProps) {
  return (
    <div className={`animate-shimmer rounded bg-charcoal-50/30 ${className}`} />
  );
}

/* ─── CollapsibleBlock ──────────────────────────────────── */

interface CollapsibleBlockProps {
  title: string;
  badge?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
  className?: string;
}

export function CollapsibleBlock({ title, badge, defaultOpen = false, children, className = "" }: CollapsibleBlockProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className={`rounded-lg border border-charcoal-50/20 ${className}`}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-cream-400 hover:text-cream-200 transition-colors"
      >
        <svg
          className={`h-3.5 w-3.5 shrink-0 text-cream-500 transition-transform duration-150 ${open ? "rotate-90" : ""}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="m9 5 7 7-7 7" />
        </svg>
        <span className="flex-1 truncate">{title}</span>
        {badge}
      </button>
      {open && (
        <div className="border-t border-charcoal-50/15 px-3 py-2 animate-fade-in">
          {children}
        </div>
      )}
    </div>
  );
}

/* ─── SlidePanel ────────────────────────────────────────── */

interface SlidePanelProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  width?: string;
  children: ReactNode;
}

export function SlidePanel({ open, onClose, title, width = "w-[480px]", children }: SlidePanelProps) {
  if (!open) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm animate-fade-in"
        onClick={onClose}
      />
      {/* Panel */}
      <div className={`fixed right-0 top-0 bottom-0 z-50 ${width} flex flex-col bg-charcoal-300 border-l border-charcoal-50/30 shadow-2xl animate-slide-in-right`}>
        {/* Header */}
        {title && (
          <div className="flex items-center justify-between border-b border-charcoal-50/20 px-5 py-4">
            <h2 className="text-sm font-semibold text-cream-100">{title}</h2>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-cream-500 hover:text-cream-200 hover:bg-charcoal-50/30 transition-colors"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        )}
        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          {children}
        </div>
      </div>
    </>
  );
}
