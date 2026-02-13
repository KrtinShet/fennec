"use client";

import { cn } from "@/lib/utils";
import {
  Bot,
  Brain,
  ListTodo,
  Play,
  CheckCircle2,
  XCircle,
} from "lucide-react";

interface ThinkingIndicatorProps {
  status: string;
  detail?: string;
}

/* ── Bouncing dots ───────────────────────────────────────────────── */
function BouncingDots() {
  return (
    <span className="inline-flex items-center gap-[3px] ml-0.5">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="inline-block h-[5px] w-[5px] rounded-full bg-current animate-bounce-dot"
          style={{ animationDelay: `${i * 160}ms` }}
        />
      ))}
    </span>
  );
}

/* ── Status resolver ─────────────────────────────────────────────── */
function getStatusContent(status: string, detail?: string) {
  switch (status) {
    case "thinking":
      return {
        text: "Thinking",
        icon: <Brain className="h-4 w-4" />,
        color: "text-muted-foreground",
        glow: "shadow-[0_0_20px_oklch(0.6_0_0/0.08)]",
        showDots: true,
      };
    case "tasks_created":
      return {
        text: detail || "Tasks created",
        icon: <CheckCircle2 className="h-4 w-4" />,
        color: "text-emerald-400",
        glow: "shadow-[0_0_20px_oklch(0.65_0.15_160/0.12)]",
        showDots: false,
      };
    case "task_started":
      return {
        text: `Running: ${detail || "task"}`,
        icon: <Play className="h-4 w-4" />,
        color: "text-blue-400",
        glow: "shadow-[0_0_20px_oklch(0.65_0.15_250/0.12)]",
        showDots: true,
      };
    case "task_completed":
      return {
        text: `Completed: ${detail || "task"}`,
        icon: <CheckCircle2 className="h-4 w-4" />,
        color: "text-emerald-400",
        glow: "shadow-[0_0_20px_oklch(0.65_0.15_160/0.12)]",
        showDots: false,
      };
    case "task_failed":
      return {
        text: `Failed: ${detail || "task"}`,
        icon: <XCircle className="h-4 w-4" />,
        color: "text-red-400",
        glow: "shadow-[0_0_20px_oklch(0.55_0.2_25/0.12)]",
        showDots: false,
      };
    default:
      return {
        text: status || "Processing",
        icon: <ListTodo className="h-4 w-4" />,
        color: "text-muted-foreground",
        glow: "shadow-[0_0_20px_oklch(0.6_0_0/0.08)]",
        showDots: true,
      };
  }
}

export function ThinkingIndicator({ status, detail }: ThinkingIndicatorProps) {
  const { text, icon, color, glow, showDots } = getStatusContent(
    status,
    detail,
  );

  return (
    <div className="flex gap-3.5 px-4 py-4 animate-fade-in">
      {/* Avatar with pulsing glow */}
      <div
        className={cn(
          "relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-foreground to-foreground/80 text-background mt-0.5 transition-shadow duration-700",
          glow,
          showDots && "animate-thinking-pulse",
        )}
      >
        <Bot className="h-4 w-4" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="font-semibold text-sm text-foreground mb-2">Fennec</div>
        <div
          className={cn(
            "inline-flex items-center gap-2 text-sm rounded-xl px-3.5 py-2 bg-muted/50 border border-border/30 transition-all duration-500",
            color,
          )}
        >
          <span className="transition-transform duration-300">{icon}</span>
          <span className="transition-all duration-300">
            {text}
            {showDots && <BouncingDots />}
          </span>
        </div>
      </div>
    </div>
  );
}
