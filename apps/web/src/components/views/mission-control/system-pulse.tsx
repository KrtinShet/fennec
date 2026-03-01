"use client";

import Link from "next/link";
import type { AgentHandle, CostSummary, Project, Task } from "@/lib/types";
import { formatUsd } from "@/lib/format";
import { Card, Metric, SectionHeader, StatusDot } from "@/components/ui";

function isToday(dateStr: string): boolean {
  const d = new Date(dateStr);
  const now = new Date();
  return d.getFullYear() === now.getFullYear()
    && d.getMonth() === now.getMonth()
    && d.getDate() === now.getDate();
}

function isThisWeek(dateStr: string): boolean {
  const d = new Date(dateStr).getTime();
  const now = Date.now();
  const weekMs = 7 * 24 * 60 * 60 * 1000;
  return now - d < weekMs;
}

interface SystemPulseProps {
  agents: AgentHandle[];
  costSummary: CostSummary | null;
  tasks: Task[];
  projects: Project[];
  onAgentClick?: (sessionId: string) => void;
}

export function SystemPulse({ agents, costSummary, tasks, projects, onAgentClick }: SystemPulseProps) {
  const doneTasks = tasks.filter((t) => t.status === "done");
  const todayCount = doneTasks.filter((t) => isToday(t.updatedAt)).length;
  const weekCount = doneTasks.filter((t) => isThisWeek(t.updatedAt)).length;

  let burnRate = "---";
  const totalCost = costSummary ? Number(costSummary.totalCost) : 0;
  if (costSummary && totalCost > 0 && costSummary.eventCount > 0) {
    const perEvent = totalCost / costSummary.eventCount;
    burnRate = `${formatUsd(perEvent)}/call`;
  }

  return (
    <div className="space-y-5">
      <SectionHeader title="System Pulse" />

      {/* Active Agents */}
      <Card className="px-4 py-4">
        <Metric
          label="Active Agents"
          value={agents.length}
          accent="teal"
        />
        {agents.length > 0 ? (
          <div className="mt-3 flex items-center gap-2">
            {agents.map((a) => {
              const task = tasks.find((t) => t.id === a.taskId);
              const tooltip = task ? `${task.title} (${a.sessionId.slice(0, 8)})` : `Agent ${a.sessionId.slice(0, 8)}`;
              return (
                <button
                  key={a.sessionId}
                  onClick={() => onAgentClick?.(a.sessionId)}
                  title={tooltip}
                  className="group relative rounded-full p-0.5 transition-colors hover:bg-teal-500/20"
                >
                  <StatusDot status="active" pulse size="md" />
                </button>
              );
            })}
          </div>
        ) : (
          <p className="mt-2 text-[11px] text-text-muted/50">No agents running</p>
        )}
      </Card>

      {/* Burn Rate */}
      <Card className="px-4 py-4">
        <Metric
          label="Burn Rate"
          value={burnRate}
          accent="red"
        />
        {costSummary && (
          <p className="mt-1 font-mono text-[10px] text-text-muted/50">
            {formatUsd(costSummary.totalCost)} total across {costSummary.eventCount} calls
          </p>
        )}
      </Card>

      {/* Velocity */}
      <Card className="px-4 py-4">
        <div className="flex items-baseline gap-4">
          <Metric label="Today" value={todayCount} sub="tasks done" />
          <Metric label="This Week" value={weekCount} sub="tasks done" />
        </div>
      </Card>

      {/* Projects */}
      {projects.length > 0 && (
        <div>
          <SectionHeader title="Projects" count={projects.length} />
          <div className="mt-2 space-y-1">
            {projects.map((project) => {
              const count = tasks.filter((t) => t.projectId === project.id).length;
              return (
                <Link
                  key={project.id}
                  href={`/projects/${project.id}`}
                  className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left transition-colors hover:bg-bg-sunken"
                >
                  <span className="text-xs font-medium text-text-primary truncate">{project.name}</span>
                  <span className="font-mono text-[10px] text-text-muted tabular-nums">{count}</span>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
