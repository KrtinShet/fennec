interface ProgressBarProps {
  value: number;
  color?: "teal" | "red" | "default";
  className?: string;
}

export function ProgressBar({ value, color = "teal", className = "" }: ProgressBarProps) {
  const colorClass = {
    teal: "bg-teal-500",
    red: "bg-fennec-red-500",
    default: "bg-text-secondary",
  };

  return (
    <div className={`h-1.5 w-full overflow-hidden rounded-full bg-bg-sunken ${className}`}>
      <div
        className={`h-full rounded-full transition-all duration-500 ${colorClass[color]}`}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}
