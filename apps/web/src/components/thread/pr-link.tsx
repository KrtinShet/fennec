"use client";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import {
  GitPullRequest,
  GitMerge,
  ExternalLink,
  CircleDot,
  XCircle,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

type PrState = "open" | "closed" | "merged";

interface PrLinkProps {
  prNumber: number;
  title: string;
  htmlUrl: string;
  state: PrState;
  draft?: boolean;
  diffStats?: {
    filesChanged: number;
    insertions: number;
    deletions: number;
  };
  className?: string;
}

// ─── State Config ─────────────────────────────────────────────────────────────

const stateConfig: Record<
  PrState,
  { icon: typeof GitPullRequest; label: string; color: string; bg: string }
> = {
  open: {
    icon: CircleDot,
    label: "Open",
    color: "text-emerald-400",
    bg: "bg-emerald-500/10 border-emerald-500/20",
  },
  merged: {
    icon: GitMerge,
    label: "Merged",
    color: "text-purple-400",
    bg: "bg-purple-500/10 border-purple-500/20",
  },
  closed: {
    icon: XCircle,
    label: "Closed",
    color: "text-red-400",
    bg: "bg-red-500/10 border-red-500/20",
  },
};

// ─── Component ────────────────────────────────────────────────────────────────

export function PrLink({
  prNumber,
  title,
  htmlUrl,
  state,
  draft,
  diffStats,
  className,
}: PrLinkProps) {
  const config = stateConfig[state];
  const Icon = config.icon;

  return (
    <a
      href={htmlUrl}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "group flex items-center gap-2.5 rounded-md border border-border/20 bg-card/30 px-3 py-2 transition-colors hover:bg-card/60 hover:border-border/40",
        className,
      )}
    >
      <Icon className={cn("h-4 w-4 shrink-0", config.color)} />

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-medium text-foreground/80 truncate">
            #{prNumber}
          </span>
          <span className="text-xs text-muted-foreground/50 truncate">
            {title}
          </span>
        </div>

        {diffStats && diffStats.filesChanged > 0 && (
          <div className="flex items-center gap-2 mt-0.5 text-[10px] text-muted-foreground/30">
            <span>
              {diffStats.filesChanged} file
              {diffStats.filesChanged !== 1 ? "s" : ""}
            </span>
            <span className="text-emerald-400/50">+{diffStats.insertions}</span>
            <span className="text-red-400/50">-{diffStats.deletions}</span>
          </div>
        )}
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {draft && (
          <Badge
            variant="outline"
            className="text-[10px] px-1.5 bg-zinc-800/50 border-border/20 text-muted-foreground/50"
          >
            Draft
          </Badge>
        )}
        <Badge
          variant="outline"
          className={cn("text-[10px] px-1.5", config.bg, config.color)}
        >
          {config.label}
        </Badge>
        <ExternalLink className="h-3 w-3 text-muted-foreground/20 group-hover:text-muted-foreground/50 transition-colors" />
      </div>
    </a>
  );
}

// ─── No PR State ──────────────────────────────────────────────────────────────

export function NoPrLink({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-md border border-dashed border-border/15 px-3 py-2",
        className,
      )}
    >
      <GitPullRequest className="h-3.5 w-3.5 text-muted-foreground/20" />
      <span className="text-[11px] text-muted-foreground/25">
        No pull request yet
      </span>
    </div>
  );
}
