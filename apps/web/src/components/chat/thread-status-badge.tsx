"use client";

import { cn } from "@/lib/utils";
import { Loader2, AlertCircle, MessageSquare } from "lucide-react";
import type { ThreadStatus } from "@/hooks/use-thread-stream";

interface ThreadStatusBadgeProps {
  status: ThreadStatus;
  onRetry?: () => void;
  className?: string;
}

const STATUS_CONFIG: Record<
  ThreadStatus,
  { label: string; color: string; bg: string; pulse?: boolean }
> = {
  idle: {
    label: "Idle",
    color: "text-muted-foreground/50",
    bg: "bg-muted/30 border-border/30",
  },
  booting: {
    label: "Setting up environment...",
    color: "text-blue-400",
    bg: "bg-blue-500/10 border-blue-500/20",
    pulse: true,
  },
  working: {
    label: "Agent is working...",
    color: "text-[#FF6B2B]",
    bg: "bg-[#FF6B2B]/10 border-[#FF6B2B]/20",
    pulse: true,
  },
  awaiting_input: {
    label: "Ready",
    color: "text-emerald-400",
    bg: "bg-emerald-500/10 border-emerald-500/20",
  },
  error: {
    label: "Error",
    color: "text-red-400",
    bg: "bg-red-500/10 border-red-500/20",
  },
};

export function ThreadStatusBadge({
  status,
  onRetry,
  className,
}: ThreadStatusBadgeProps) {
  if (status === "idle") return null;

  const config = STATUS_CONFIG[status];

  return (
    <div
      className={cn(
        "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium",
        config.bg,
        config.color,
        className,
      )}
    >
      {status === "booting" && <Loader2 className="h-3 w-3 animate-spin" />}
      {status === "working" && (
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FF6B2B] opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-[#FF6B2B]" />
        </span>
      )}
      {status === "awaiting_input" && <MessageSquare className="h-3 w-3" />}
      {status === "error" && <AlertCircle className="h-3 w-3" />}
      <span>{config.label}</span>
      {status === "error" && onRetry && (
        <button
          onClick={onRetry}
          className="ml-1 underline underline-offset-2 hover:text-red-300 transition-colors"
        >
          Retry
        </button>
      )}
    </div>
  );
}
