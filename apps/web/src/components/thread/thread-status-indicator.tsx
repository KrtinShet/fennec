"use client";

import { cn } from "@/lib/utils";
import {
  Loader2,
  MessageSquare,
  AlertCircle,
  CheckCircle2,
  Lock,
} from "lucide-react";
import type { ThreadStatus } from "@/hooks/use-thread-stream";

// ─── Config ───────────────────────────────────────────────────────────────────

type StatusConfig = {
  label: string;
  color: string;
  bg: string;
  pulse?: boolean;
};

const STATUS_MAP: Record<string, StatusConfig> = {
  idle: {
    label: "Idle",
    color: "text-muted-foreground/50",
    bg: "bg-muted/20 border-border/20",
  },
  booting: {
    label: "Booting",
    color: "text-[#FF6B2B]",
    bg: "bg-[#FF6B2B]/10 border-[#FF6B2B]/20",
    pulse: true,
  },
  working: {
    label: "Working",
    color: "text-blue-400",
    bg: "bg-blue-500/10 border-blue-500/20",
    pulse: true,
  },
  awaiting_input: {
    label: "Awaiting Input",
    color: "text-yellow-400",
    bg: "bg-yellow-500/10 border-yellow-500/20",
  },
  locked: {
    label: "Locked",
    color: "text-red-400",
    bg: "bg-red-500/10 border-red-500/20",
  },
  complete: {
    label: "Complete",
    color: "text-emerald-400",
    bg: "bg-emerald-500/10 border-emerald-500/20",
  },
  error: {
    label: "Error",
    color: "text-red-400",
    bg: "bg-red-500/10 border-red-500/20",
  },
};

// ─── Icons ────────────────────────────────────────────────────────────────────

function StatusIcon({ status }: { status: string }) {
  switch (status) {
    case "booting":
      return <Loader2 className="h-3 w-3 animate-spin" />;
    case "working":
      return (
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-blue-400 opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-blue-400" />
        </span>
      );
    case "awaiting_input":
      return <MessageSquare className="h-3 w-3" />;
    case "locked":
      return <Lock className="h-3 w-3" />;
    case "complete":
      return <CheckCircle2 className="h-3 w-3" />;
    case "error":
      return <AlertCircle className="h-3 w-3" />;
    default:
      return null;
  }
}

// ─── Component ────────────────────────────────────────────────────────────────

interface ThreadStatusIndicatorProps {
  status: ThreadStatus | "locked" | "complete";
  className?: string;
}

export function ThreadStatusIndicator({
  status,
  className,
}: ThreadStatusIndicatorProps) {
  if (status === "idle") return null;

  const config = STATUS_MAP[status] ?? STATUS_MAP.idle;

  return (
    <div
      className={cn(
        "flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium",
        config.bg,
        config.color,
        className,
      )}
    >
      <StatusIcon status={status} />
      <span>{config.label}</span>
    </div>
  );
}
