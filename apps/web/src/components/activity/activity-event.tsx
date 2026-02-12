"use client";

import { useState, useRef, useEffect } from "react";
import {
  CheckCircle,
  XCircle,
  Clock,
  Zap,
  Workflow,
  ShieldCheck,
  ChevronDown,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import {
  ActivityEvent as ActivityEventType,
  ActivityType,
  ACTIVITY_TYPE_LABELS,
} from "@/types/activity";

const TYPE_CONFIG: Record<
  ActivityType,
  {
    icon: typeof Clock;
    dotClass: string;
    iconBgClass: string;
    iconColorClass: string;
    badgeClass: string;
    lineClass: string;
  }
> = {
  task_started: {
    icon: Clock,
    dotClass: "bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]",
    iconBgClass: "bg-blue-500/15 ring-1 ring-blue-500/25",
    iconColorClass: "text-blue-400",
    badgeClass:
      "bg-blue-500/10 text-blue-400 border-blue-500/20 hover:bg-blue-500/15",
    lineClass: "bg-blue-500/20",
  },
  task_completed: {
    icon: CheckCircle,
    dotClass: "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]",
    iconBgClass: "bg-emerald-500/15 ring-1 ring-emerald-500/25",
    iconColorClass: "text-emerald-400",
    badgeClass:
      "bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/15",
    lineClass: "bg-emerald-500/20",
  },
  task_failed: {
    icon: XCircle,
    dotClass: "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]",
    iconBgClass: "bg-red-500/15 ring-1 ring-red-500/25",
    iconColorClass: "text-red-400",
    badgeClass:
      "bg-red-500/10 text-red-400 border-red-500/20 hover:bg-red-500/15",
    lineClass: "bg-red-500/20",
  },
  system_event: {
    icon: Zap,
    dotClass: "bg-zinc-400 shadow-[0_0_6px_rgba(161,161,170,0.3)]",
    iconBgClass: "bg-zinc-500/15 ring-1 ring-zinc-500/25",
    iconColorClass: "text-zinc-400",
    badgeClass:
      "bg-zinc-500/10 text-zinc-400 border-zinc-500/20 hover:bg-zinc-500/15",
    lineClass: "bg-zinc-500/20",
  },
  flow_run_started: {
    icon: Workflow,
    dotClass: "bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]",
    iconBgClass: "bg-blue-500/15 ring-1 ring-blue-500/25",
    iconColorClass: "text-blue-400",
    badgeClass:
      "bg-blue-500/10 text-blue-400 border-blue-500/20 hover:bg-blue-500/15",
    lineClass: "bg-blue-500/20",
  },
  flow_run_completed: {
    icon: Workflow,
    dotClass: "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]",
    iconBgClass: "bg-emerald-500/15 ring-1 ring-emerald-500/25",
    iconColorClass: "text-emerald-400",
    badgeClass:
      "bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/15",
    lineClass: "bg-emerald-500/20",
  },
  flow_run_failed: {
    icon: Workflow,
    dotClass: "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]",
    iconBgClass: "bg-red-500/15 ring-1 ring-red-500/25",
    iconColorClass: "text-red-400",
    badgeClass:
      "bg-red-500/10 text-red-400 border-red-500/20 hover:bg-red-500/15",
    lineClass: "bg-red-500/20",
  },
  flow_approval_pending: {
    icon: ShieldCheck,
    dotClass: "bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]",
    iconBgClass: "bg-amber-500/15 ring-1 ring-amber-500/25",
    iconColorClass: "text-amber-400",
    badgeClass:
      "bg-amber-500/10 text-amber-400 border-amber-500/20 hover:bg-amber-500/15",
    lineClass: "bg-amber-500/20",
  },
};

export function relativeTime(timestamp: string): string {
  const diff = Date.now() - new Date(timestamp).getTime();
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "yesterday";
  if (days < 7) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

interface ActivityEventProps {
  event: ActivityEventType;
  isLast?: boolean;
  animationDelay?: number;
}

export function ActivityEventRow({
  event,
  isLast = false,
  animationDelay = 0,
}: ActivityEventProps) {
  const [expanded, setExpanded] = useState(false);
  const detailsRef = useRef<HTMLDivElement>(null);
  const [detailsHeight, setDetailsHeight] = useState(0);
  const config = TYPE_CONFIG[event.type];
  const Icon = config.icon;
  const hasDetails = event.data && Object.keys(event.data).length > 0;

  useEffect(() => {
    if (detailsRef.current) {
      setDetailsHeight(detailsRef.current.scrollHeight);
    }
  }, [expanded, event.data]);

  return (
    <div
      className="animate-slide-up"
      style={{ animationDelay: `${animationDelay}ms` }}
    >
      <div className="group relative flex gap-4 px-2">
        {/* Timeline spine */}
        <div className="relative flex flex-col items-center">
          {/* Icon circle */}
          <div
            className={cn(
              "relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-transform duration-200 group-hover:scale-110",
              config.iconBgClass
            )}
          >
            <Icon className={cn("h-4 w-4", config.iconColorClass)} />
          </div>
          {/* Vertical line */}
          {!isLast && (
            <div className="w-px flex-1 bg-border/60 mt-1" />
          )}
        </div>

        {/* Content card */}
        <div
          className={cn(
            "flex-1 min-w-0 pb-6 transition-all duration-200",
            "group-hover:translate-x-0.5"
          )}
        >
          <div
            className={cn(
              "rounded-lg border border-border/50 bg-card/50 p-3 transition-all duration-200",
              "hover:border-border hover:bg-card/80",
              "backdrop-blur-sm"
            )}
          >
            {/* Top row: badge + timestamp */}
            <div className="flex items-center justify-between gap-3 mb-1.5">
              <div className="flex items-center gap-2 min-w-0">
                <Badge
                  className={cn(
                    "text-[10px] px-2 py-0.5 font-medium shrink-0 transition-colors",
                    config.badgeClass
                  )}
                >
                  {ACTIVITY_TYPE_LABELS[event.type]}
                </Badge>
                <span className="text-xs font-semibold text-foreground/90 truncate">
                  {event.actor}
                </span>
              </div>
              <span className="text-[11px] text-muted-foreground whitespace-nowrap tabular-nums">
                {relativeTime(event.timestamp)}
              </span>
            </div>

            {/* Description */}
            <p className="text-sm text-foreground/80 leading-relaxed">
              {event.description}
            </p>

            {/* Expandable details */}
            {hasDetails && (
              <div className="mt-2">
                <button
                  onClick={() => setExpanded(!expanded)}
                  className={cn(
                    "flex items-center gap-1.5 text-[11px] font-medium transition-colors",
                    "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <ChevronDown
                    className={cn(
                      "h-3 w-3 transition-transform duration-200",
                      expanded ? "rotate-0" : "-rotate-90"
                    )}
                  />
                  {expanded ? "Hide details" : "Show details"}
                </button>

                <div
                  className="overflow-hidden transition-all duration-300 ease-in-out"
                  style={{
                    maxHeight: expanded ? `${detailsHeight + 16}px` : "0px",
                    opacity: expanded ? 1 : 0,
                  }}
                >
                  <div ref={detailsRef}>
                    <pre
                      className={cn(
                        "mt-2 text-[11px] leading-relaxed text-muted-foreground",
                        "bg-background/50 rounded-md border border-border/30 p-2.5",
                        "overflow-x-auto font-mono"
                      )}
                    >
                      {JSON.stringify(event.data, null, 2)}
                    </pre>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
