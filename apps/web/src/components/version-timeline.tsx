"use client";

import { Bot, CheckCircle2, Clock, ExternalLink, FileCode2, Loader2, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Version } from "@/lib/mock-versions";

const STATUS_CONFIG: Record<
  Version["status"],
  { color: string; dotColor: string; label: string; Icon: typeof CheckCircle2 }
> = {
  deployed: {
    color: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
    dotColor: "bg-emerald-500",
    label: "Deployed",
    Icon: CheckCircle2,
  },
  building: {
    color: "border-amber-500/30 bg-amber-500/10 text-amber-300",
    dotColor: "bg-amber-500",
    label: "Building",
    Icon: Loader2,
  },
  failed: {
    color: "border-red-500/30 bg-red-500/10 text-red-300",
    dotColor: "bg-red-500",
    label: "Failed",
    Icon: XCircle,
  },
  pending: {
    color: "border-zinc-500/30 bg-zinc-500/10 text-zinc-400",
    dotColor: "bg-zinc-500",
    label: "Pending",
    Icon: Clock,
  },
};

const AUTHOR_COLORS: Record<string, string> = {
  "claude-opus": "border-violet-500/30 bg-violet-500/10 text-violet-300",
  "claude-sonnet": "border-blue-500/30 bg-blue-500/10 text-blue-300",
  codex: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
};

interface VersionTimelineProps {
  versions: Version[];
  onPreview?: (version: Version) => void;
  className?: string;
}

export function VersionTimeline({
  versions,
  onPreview,
  className,
}: VersionTimelineProps) {
  if (versions.length === 0) {
    return (
      <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
        No versions yet
      </div>
    );
  }

  return (
    <div className={cn("relative", className)}>
      {versions.map((version, index) => {
        const isLast = index === versions.length - 1;
        const isFirst = index === 0;
        const config = STATUS_CONFIG[version.status];
        const authorColor =
          AUTHOR_COLORS[version.author] ??
          "border-zinc-500/30 bg-zinc-500/10 text-zinc-400";

        return (
          <div key={version.id} className="relative flex gap-3">
            {/* Timeline track */}
            <div className="flex flex-col items-center shrink-0">
              {/* Dot */}
              <div
                className={cn(
                  "relative z-10 h-2.5 w-2.5 rounded-full ring-2 ring-background",
                  config.dotColor,
                  isFirst && "h-3 w-3",
                  version.status === "building" && "animate-pulse"
                )}
              />
              {/* Line */}
              {!isLast && (
                <div className="w-px flex-1 bg-border/40 min-h-[24px]" />
              )}
            </div>

            {/* Content */}
            <div
              className={cn(
                "flex-1 pb-5 min-w-0",
                isLast && "pb-0"
              )}
            >
              {/* Top row: version badge + timestamp */}
              <div className="flex items-center gap-2 mb-1.5">
                <span
                  className={cn(
                    "text-xs font-semibold font-mono",
                    isFirst ? "text-foreground" : "text-muted-foreground"
                  )}
                >
                  {version.number}
                </span>
                <span className="text-[10px] text-muted-foreground/60">
                  {version.timestamp}
                </span>
                <Badge
                  variant="outline"
                  className={cn("text-[9px] px-1.5 py-0", config.color)}
                >
                  {config.label}
                </Badge>
              </div>

              {/* Description */}
              <p className="text-sm text-foreground/80 mb-2 leading-relaxed">
                {version.description}
              </p>

              {/* Bottom row: author + stats + preview */}
              <div className="flex items-center gap-2 flex-wrap">
                <Badge
                  variant="outline"
                  className={cn("text-[9px] px-1.5 py-0 gap-1", authorColor)}
                >
                  <Bot className="h-2.5 w-2.5" />
                  {version.author}
                </Badge>
                <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                  <FileCode2 className="h-2.5 w-2.5" />
                  {version.filesChanged} file
                  {version.filesChanged !== 1 ? "s" : ""}
                </span>
                <span className="text-[10px] font-mono text-emerald-400">
                  +{version.linesAdded}
                </span>
                <span className="text-[10px] font-mono text-red-400">
                  -{version.linesRemoved}
                </span>
                {version.previewUrl && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-5 px-1.5 text-[10px] gap-1 text-muted-foreground hover:text-foreground"
                    onClick={() => onPreview?.(version)}
                  >
                    <ExternalLink className="h-2.5 w-2.5" />
                    Preview
                  </Button>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
