"use client";

import { useMemo } from "react";
import { Activity, CheckCircle, TrendingUp, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { ActivityEvent } from "@/types/activity";
import { relativeTime } from "./activity-event";

interface ActivityStatsProps {
  events: ActivityEvent[];
}

interface StatCard {
  label: string;
  value: string;
  icon: typeof Activity;
  iconColor: string;
  iconBg: string;
}

export function ActivityStats({ events }: ActivityStatsProps) {
  const stats = useMemo((): StatCard[] => {
    const total = events.length;
    const completed = events.filter(
      (e) => e.type === "task_completed"
    ).length;
    const tasks = events.filter((e) => e.type.startsWith("task_")).length;
    const successRate = tasks > 0 ? Math.round((completed / tasks) * 100) : 0;
    const latest = events.length > 0 ? events[0] : null;

    return [
      {
        label: "Total Events",
        value: total.toLocaleString(),
        icon: Activity,
        iconColor: "text-blue-400",
        iconBg: "bg-blue-500/10 ring-1 ring-blue-500/20",
      },
      {
        label: "Tasks Completed",
        value: completed.toLocaleString(),
        icon: CheckCircle,
        iconColor: "text-emerald-400",
        iconBg: "bg-emerald-500/10 ring-1 ring-emerald-500/20",
      },
      {
        label: "Success Rate",
        value: tasks > 0 ? `${successRate}%` : "--",
        icon: TrendingUp,
        iconColor:
          successRate >= 80
            ? "text-emerald-400"
            : successRate >= 50
              ? "text-amber-400"
              : "text-red-400",
        iconBg:
          successRate >= 80
            ? "bg-emerald-500/10 ring-1 ring-emerald-500/20"
            : successRate >= 50
              ? "bg-amber-500/10 ring-1 ring-amber-500/20"
              : "bg-red-500/10 ring-1 ring-red-500/20",
      },
      {
        label: "Latest Activity",
        value: latest ? relativeTime(latest.timestamp) : "--",
        icon: Clock,
        iconColor: "text-violet-400",
        iconBg: "bg-violet-500/10 ring-1 ring-violet-500/20",
      },
    ];
  }, [events]);

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {stats.map((stat, i) => {
        const Icon = stat.icon;
        return (
          <div
            key={stat.label}
            className={cn(
              "group relative overflow-hidden rounded-lg border border-border/50",
              "bg-card/50 backdrop-blur-sm p-3.5",
              "transition-all duration-200 hover:border-border hover:bg-card/80",
              "animate-slide-up"
            )}
            style={{ animationDelay: `${i * 60}ms` }}
          >
            <div className="flex items-start justify-between">
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                  {stat.label}
                </p>
                <p className="text-2xl font-bold tracking-tight text-foreground">
                  {stat.value}
                </p>
              </div>
              <div
                className={cn(
                  "flex h-9 w-9 items-center justify-center rounded-lg transition-transform duration-200 group-hover:scale-110",
                  stat.iconBg
                )}
              >
                <Icon className={cn("h-4.5 w-4.5", stat.iconColor)} />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
