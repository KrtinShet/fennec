"use client";

import { useState, useMemo } from "react";
import {
  Activity,
  CheckCircle2,
  XCircle,
  Play,
  AlertCircle,
  Workflow,
  Zap,
  Filter,
} from "lucide-react";
import { useWorkspace } from "@/contexts/workspace-context";
import { useProject } from "@/contexts/project-context";
import { useGetActivity } from "@/api/activity";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { ActivityType, ActivityFilter } from "@/types/activity";

// ─── Constants ───────────────────────────────────────────────────────────────

const TYPE_STYLES: Record<
  ActivityType,
  { icon: typeof Activity; text: string; bg: string }
> = {
  task_started: {
    icon: Play,
    text: "text-blue-400",
    bg: "bg-blue-500/10",
  },
  task_completed: {
    icon: CheckCircle2,
    text: "text-emerald-400",
    bg: "bg-emerald-500/10",
  },
  task_failed: {
    icon: XCircle,
    text: "text-red-400",
    bg: "bg-red-500/10",
  },
  system_event: {
    icon: Zap,
    text: "text-zinc-400",
    bg: "bg-zinc-500/10",
  },
  flow_run_started: {
    icon: Workflow,
    text: "text-blue-400",
    bg: "bg-blue-500/10",
  },
  flow_run_completed: {
    icon: CheckCircle2,
    text: "text-emerald-400",
    bg: "bg-emerald-500/10",
  },
  flow_run_failed: {
    icon: XCircle,
    text: "text-red-400",
    bg: "bg-red-500/10",
  },
  flow_approval_pending: {
    icon: AlertCircle,
    text: "text-amber-400",
    bg: "bg-amber-500/10",
  },
};

const FILTER_OPTIONS: { value: ActivityFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "tasks", label: "Tasks" },
  { value: "flows", label: "Flows" },
  { value: "system", label: "System" },
];

function matchesFilter(type: ActivityType, filter: ActivityFilter): boolean {
  if (filter === "all") return true;
  if (filter === "tasks") return type.startsWith("task_");
  if (filter === "flows") return type.startsWith("flow_");
  if (filter === "system") return type === "system_event";
  return true;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatRelativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

// ─── Loading Skeleton ────────────────────────────────────────────────────────

function ActivitySkeleton() {
  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="space-y-1.5">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-4 w-56" />
        </div>
      </div>
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="flex items-start gap-3">
          <Skeleton className="h-8 w-8 rounded-lg shrink-0" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export default function ActivityPage() {
  const { currentWorkspace } = useWorkspace();
  const { currentProject } = useProject();
  const projectId = currentProject?.id ?? "";
  const { events, eventsLoading, eventsEmpty } = useGetActivity(projectId);
  const [filter, setFilter] = useState<ActivityFilter>("all");

  const filtered = useMemo(
    () => events.filter((e) => matchesFilter(e.type, filter)),
    [events, filter],
  );

  if (!currentWorkspace) {
    return (
      <div className="flex items-center justify-center h-full animate-fade-in">
        <div className="text-center space-y-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted/30 ring-4 ring-muted/10 mx-auto">
            <Activity className="h-6 w-6 text-muted-foreground/30" />
          </div>
          <p className="text-sm font-medium text-muted-foreground">
            Select a workspace
          </p>
        </div>
      </div>
    );
  }

  if (eventsLoading) return <ActivitySkeleton />;

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="p-6 space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold text-foreground">Activity</h1>
            <p className="text-xs text-muted-foreground/60 mt-0.5">
              Recent events across your project
            </p>
          </div>

          {/* Filter pills */}
          <div className="flex items-center gap-1 rounded-lg border border-border/20 bg-card/30 p-0.5">
            <Filter className="h-3 w-3 text-muted-foreground/40 mx-1.5" />
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => setFilter(opt.value)}
                className={cn(
                  "rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors",
                  filter === opt.value
                    ? "bg-muted/30 text-foreground"
                    : "text-muted-foreground/60 hover:text-foreground",
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Event list */}
        {eventsEmpty || filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 space-y-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted/20 ring-4 ring-muted/10">
              <Activity className="h-6 w-6 text-muted-foreground/30" />
            </div>
            <div className="text-center">
              <p className="text-sm font-medium text-muted-foreground">
                No activity yet
              </p>
              <p className="text-xs text-muted-foreground/60 mt-1">
                Events will appear here as you work on your project.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-1">
            {filtered.map((event) => {
              const style = TYPE_STYLES[event.type];
              const Icon = style.icon;
              return (
                <div
                  key={event.id}
                  className="flex items-start gap-3 rounded-lg px-3 py-2.5 hover:bg-muted/5 transition-colors"
                >
                  <div
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                      style.bg,
                    )}
                  >
                    <Icon className={cn("h-4 w-4", style.text)} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-foreground/90 leading-snug">
                      {event.description}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[11px] text-muted-foreground/50">
                        {event.actor}
                      </span>
                      <span className="text-border/40">·</span>
                      <span className="text-[11px] text-muted-foreground/40">
                        {formatRelativeTime(event.timestamp)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
