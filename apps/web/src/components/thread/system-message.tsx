"use client";

import { cn } from "@/lib/utils";
import {
  Server,
  GitBranch,
  Wrench,
  CheckCircle2,
  AlertCircle,
  Info,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

type SystemEventType =
  | "sandbox_booted"
  | "repo_cloned"
  | "tools_available"
  | "status_change"
  | "error"
  | "info";

interface SystemMessageProps {
  type: SystemEventType;
  content: string;
  tools?: string[];
  timestamp?: string;
  className?: string;
}

// ─── Icon map ─────────────────────────────────────────────────────────────────

function SystemIcon({ type }: { type: SystemEventType }) {
  const cls = "h-3 w-3";
  switch (type) {
    case "sandbox_booted":
      return <Server className={cls} />;
    case "repo_cloned":
      return <GitBranch className={cls} />;
    case "tools_available":
      return <Wrench className={cls} />;
    case "status_change":
      return <CheckCircle2 className={cls} />;
    case "error":
      return <AlertCircle className={cls} />;
    case "info":
    default:
      return <Info className={cls} />;
  }
}

// ─── Component ────────────────────────────────────────────────────────────────

export function SystemMessage({
  type,
  content,
  tools,
  timestamp,
  className,
}: SystemMessageProps) {
  return (
    <div className={cn("flex items-center gap-3 px-4 py-2", className)}>
      <div className="flex-1 h-px bg-border/20" />
      <div
        className={cn(
          "flex items-center gap-1.5 text-[11px] text-muted-foreground/50",
          type === "error" && "text-red-400/60",
        )}
      >
        <SystemIcon type={type} />
        <span>{content}</span>
        {timestamp && (
          <span className="text-muted-foreground/30 ml-1">
            {new Date(timestamp).toLocaleTimeString(undefined, {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
        )}
      </div>
      <div className="flex-1 h-px bg-border/20" />

      {/* Tool list (compact) */}
      {tools && tools.length > 0 && (
        <div className="absolute left-1/2 -translate-x-1/2 top-full mt-1 flex flex-wrap gap-1 justify-center">
          {tools.map((tool) => (
            <span
              key={tool}
              className="rounded-full bg-muted/30 border border-border/20 px-2 py-0.5 text-[10px] font-mono text-muted-foreground/40"
            >
              {tool}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
