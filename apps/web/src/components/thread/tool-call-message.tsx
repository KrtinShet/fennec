"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import {
  Pencil,
  TerminalSquare,
  Eye,
  FilePlus,
  Search,
  Filter,
  ChevronRight,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Clock,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

type ToolType = "Edit" | "Bash" | "Read" | "Write" | "Glob" | "Grep" | string;
type ToolStatus = "running" | "completed" | "error";

interface ToolCallMessageProps {
  toolName: ToolType;
  filePath?: string;
  status: ToolStatus;
  input?: string;
  output?: string;
  durationMs?: number;
  defaultExpanded?: boolean;
  className?: string;
}

// ─── Icon map ─────────────────────────────────────────────────────────────────

const TOOL_ICONS: Record<string, typeof Pencil> = {
  Edit: Pencil,
  Bash: TerminalSquare,
  Read: Eye,
  Write: FilePlus,
  Glob: Search,
  Grep: Filter,
};

function ToolIcon({ name }: { name: string }) {
  const Icon = TOOL_ICONS[name] ?? TerminalSquare;
  return <Icon className="h-3.5 w-3.5" />;
}

function StatusIcon({ status }: { status: ToolStatus }) {
  switch (status) {
    case "running":
      return <Loader2 className="h-3 w-3 animate-spin text-blue-400" />;
    case "completed":
      return <CheckCircle2 className="h-3 w-3 text-emerald-400" />;
    case "error":
      return <AlertCircle className="h-3 w-3 text-red-400" />;
  }
}

function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function ToolCallMessage({
  toolName,
  filePath,
  status,
  input,
  output,
  durationMs,
  defaultExpanded,
  className,
}: ToolCallMessageProps) {
  const [expanded, setExpanded] = useState(
    defaultExpanded ?? status === "running",
  );

  return (
    <div
      className={cn(
        "rounded-lg border border-border/20 bg-muted/10 overflow-hidden",
        className,
      )}
    >
      {/* ── Header (always visible) ────────────────────────────────── */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-2 w-full px-3 py-2 text-left hover:bg-muted/20 transition-colors"
      >
        <ChevronRight
          className={cn(
            "h-3 w-3 text-muted-foreground/40 transition-transform duration-150",
            expanded && "rotate-90",
          )}
        />
        <ToolIcon name={toolName} />
        <span className="text-xs font-medium text-foreground/80">
          {toolName}
        </span>
        {filePath && (
          <span className="text-[11px] font-mono text-muted-foreground/50 truncate">
            {filePath}
          </span>
        )}
        <div className="flex-1" />
        {durationMs != null && status !== "running" && (
          <span className="flex items-center gap-0.5 text-[10px] text-muted-foreground/30">
            <Clock className="h-2.5 w-2.5" />
            {formatDuration(durationMs)}
          </span>
        )}
        <StatusIcon status={status} />
      </button>

      {/* ── Expanded details ───────────────────────────────────────── */}
      {expanded && (input || output) && (
        <div className="border-t border-border/10">
          {input && (
            <div className="px-3 py-2">
              <p className="text-[10px] text-muted-foreground/40 uppercase tracking-wider mb-1">
                Input
              </p>
              <pre className="text-[11px] font-mono text-foreground/70 whitespace-pre-wrap break-all max-h-[200px] overflow-y-auto">
                {input}
              </pre>
            </div>
          )}
          {output && (
            <div className="px-3 py-2 border-t border-border/10">
              <p className="text-[10px] text-muted-foreground/40 uppercase tracking-wider mb-1">
                Output
              </p>
              <pre
                className={cn(
                  "text-[11px] font-mono whitespace-pre-wrap break-all max-h-[300px] overflow-y-auto",
                  status === "error" ? "text-red-400/80" : "text-foreground/70",
                )}
              >
                {output}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
