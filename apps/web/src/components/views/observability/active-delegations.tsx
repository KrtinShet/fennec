"use client";

import { useEffect, useState } from "react";
import type { AgentWorkloadEntry } from "@/lib/types";
import { Card, SectionHeader, StatusDot, Badge, EmptyState, Skeleton } from "@/components/ui";

function formatElapsed(startedAt: string): string {
  const diff = Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000);
  if (diff < 60) return `${diff}s`;
  const mins = Math.floor(diff / 60);
  const secs = diff % 60;
  if (mins < 60) return `${mins}m ${secs}s`;
  const hours = Math.floor(mins / 60);
  return `${hours}h ${mins % 60}m`;
}

interface ActiveDelegationsProps {
  data: AgentWorkloadEntry[] | undefined;
  isLoading: boolean;
  onTaskClick?: (taskId: string) => void;
}

export function ActiveDelegations({ data, isLoading, onTaskClick }: ActiveDelegationsProps) {
  const [, setTick] = useState(0);

  // Update elapsed times every second
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const allTasks = (data ?? []).flatMap((agent) =>
    agent.currentTasks.map((task) => ({
      ...task,
      agentPlugin: agent.agentPlugin,
    })),
  );

  return (
    <Card className="flex flex-col overflow-hidden">
      <div className="px-4 pt-4 pb-2">
        <SectionHeader title="Active Delegations" count={allTasks.length} />
      </div>
      {isLoading ? (
        <div className="space-y-2 px-4 pb-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : allTasks.length === 0 ? (
        <div className="px-4 pb-4">
          <EmptyState title="No active delegations" description="Agents will appear here when executing tasks" />
        </div>
      ) : (
        <div className="max-h-64 overflow-y-auto">
          {allTasks.map((task) => {
            const isStuck = task.durationSoFar > 600_000; // 10+ minutes
            return (
              <div
                key={`${task.taskId}-${task.agentPlugin}`}
                className="flex items-center gap-3 border-t border-border-subtle px-4 py-2.5 hover:bg-bg-sunken transition-colors cursor-pointer"
                onClick={() => onTaskClick?.(task.taskId)}
              >
                <StatusDot status={isStuck ? "stuck" : "active"} pulse={!isStuck} />
                <span className="text-[11px] font-medium text-text-secondary shrink-0 w-20 truncate">
                  {task.agentPlugin}
                </span>
                <span className="text-xs text-text-primary truncate flex-1">
                  {task.taskTitle}
                </span>
                <Badge variant={task.stage === "running" ? "teal" : "default"} size="sm">
                  {task.stage}
                </Badge>
                <span className="text-[11px] font-mono text-text-muted tabular-nums shrink-0">
                  {formatElapsed(task.startedAt)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
