"use client";

/**
 * Deterministic color from a string (user ID or email).
 * Hashes the string and picks from a palette of muted, accessible colors.
 */
const COLORS = [
  "#6366f1", // indigo
  "#8b5cf6", // violet
  "#ec4899", // pink
  "#f43f5e", // rose
  "#f97316", // orange
  "#eab308", // yellow
  "#22c55e", // green
  "#14b8a6", // teal
  "#06b6d4", // cyan
  "#3b82f6", // blue
];

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase();
  }
  return (parts[0]?.[0] ?? "?").toUpperCase();
}

interface AvatarProps {
  userId: string;
  name: string;
  size?: "sm" | "md" | "lg";
  showOnline?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: "h-6 w-6 text-[10px]",
  md: "h-7 w-7 text-[11px]",
  lg: "h-9 w-9 text-xs",
};

export function Avatar({ userId, name, size = "sm", showOnline, className = "" }: AvatarProps) {
  const color = COLORS[hashString(userId) % COLORS.length]!;
  const initials = getInitials(name);

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      <div
        className={`${SIZE_MAP[size]} flex items-center justify-center rounded-full font-medium text-white ring-2 ring-bg-page`}
        style={{ backgroundColor: color }}
        title={name}
      >
        {initials}
      </div>
      {showOnline && (
        <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-fennec-green-400 ring-2 ring-bg-page" />
      )}
    </div>
  );
}
