"use client";

import { cn } from "@/lib/utils";

export interface DiffLine {
  type: "add" | "remove" | "context";
  content: string;
  lineNumber?: number;
}

interface DiffViewProps {
  filePath: string;
  lines: DiffLine[];
  className?: string;
}

export function DiffView({ filePath, lines, className }: DiffViewProps) {
  return (
    <div
      className={cn(
        "rounded border border-border/30 overflow-hidden",
        className,
      )}
    >
      {/* File path header */}
      <div className="flex items-center gap-2 px-3 py-1.5 bg-muted/50 border-b border-border/20">
        <span className="text-[11px] font-mono text-muted-foreground">
          {filePath}
        </span>
      </div>

      {/* Diff lines */}
      <div className="font-mono text-xs leading-[1.6]">
        {lines.map((line, i) => {
          const prefix =
            line.type === "add" ? "+" : line.type === "remove" ? "-" : " ";
          return (
            <div
              key={i}
              className={cn(
                "flex",
                line.type === "add" &&
                  "bg-emerald-500/15 dark:bg-emerald-500/10",
                line.type === "remove" && "bg-red-500/15 dark:bg-red-500/10",
              )}
            >
              {/* Line number */}
              <span className="w-10 shrink-0 text-right pr-2 select-none text-muted-foreground/40 text-[10px] leading-[1.6]">
                {line.lineNumber ?? ""}
              </span>
              {/* Prefix + content */}
              <span
                className={cn(
                  "flex-1 px-2 whitespace-pre",
                  line.type === "add" &&
                    "text-emerald-700 dark:text-emerald-400",
                  line.type === "remove" && "text-red-700 dark:text-red-400",
                  line.type === "context" && "text-muted-foreground",
                )}
              >
                {prefix} {line.content}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
