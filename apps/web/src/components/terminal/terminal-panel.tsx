"use client";

import { useState, useCallback } from "react";
import { cn } from "@/lib/utils";
import { LiveTerminal } from "./live-terminal";
import { Terminal, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";

interface TerminalPanelProps {
  className?: string;
}

export function TerminalPanel({ className }: TerminalPanelProps) {
  const [expanded, setExpanded] = useState(false);

  const toggle = useCallback(() => {
    setExpanded((prev) => !prev);
  }, []);

  return (
    <div
      className={cn(
        "fixed bottom-0 left-0 right-0 z-40 flex flex-col",
        "transition-[height] duration-300 ease-in-out",
        expanded ? "h-[30vh]" : "h-10",
        className
      )}
    >
      {/* ── Toggle handle ──────────────────────────────────────────── */}
      <button
        onClick={toggle}
        className={cn(
          "flex items-center gap-2 px-4 h-10 shrink-0",
          "bg-muted/50 border-t border-border/30",
          "hover:bg-muted/70 transition-colors duration-150 cursor-pointer",
          "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        )}
      >
        <Terminal className="h-3.5 w-3.5 text-muted-foreground" />
        <span className="text-[11px] font-mono text-muted-foreground font-medium">
          Terminal
        </span>
        <div className="flex items-center gap-1.5 ml-2">
          <div className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-[10px] text-muted-foreground/60">1 agent active</span>
        </div>
        <div className="flex-1" />
        {expanded ? (
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
        ) : (
          <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" />
        )}
      </button>

      {/* ── Terminal content ────────────────────────────────────────── */}
      {expanded && (
        <div className="flex-1 min-h-0">
          <LiveTerminal className="h-full rounded-none" />
        </div>
      )}
    </div>
  );
}
