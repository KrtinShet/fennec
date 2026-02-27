type StatusDotStatus = "active" | "idle" | "stuck" | "completed" | "errored" | "pending" | "default";

interface StatusDotProps {
  status: StatusDotStatus;
  pulse?: boolean;
  size?: "sm" | "md";
}

const STATUS_DOT_COLORS: Record<StatusDotStatus, string> = {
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
