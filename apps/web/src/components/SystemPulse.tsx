import type { AgentHandle, CostSummary, Project, Task } from "../lib/types.js";
import { formatUsd } from "../lib/format.js";
import { Card, Metric, SectionHeader, StatusDot } from "./ui/index.js";

/* ─── Helpers ──────────────────────────────────────────── */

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

/* ─── SystemPulse ──────────────────────────────────────── */

interface SystemPulseProps {
  agents: AgentHandle[];
  costSummary: CostSummary | null;
  tasks: Task[];
  projects: Project[];
  onProjectClick: (project: Project) => void;
}

export function SystemPulse({ agents, costSummary, tasks, projects, onProjectClick }: SystemPulseProps) {
  const doneTasks = tasks.filter((t) => t.status === "done");
  const todayCount = doneTasks.filter((t) => isToday(t.updatedAt)).length;
  const weekCount = doneTasks.filter((t) => isThisWeek(t.updatedAt)).length;

  // Burn rate: total cost / hours since earliest cost event
  // We approximate by using the cost summary
  let burnRate = "---";
  if (costSummary && costSummary.totalCost > 0 && costSummary.eventCount > 0) {
    // Approximate: assume events span roughly the last N hours based on event count
    // Simple heuristic: cost per hour = totalCost / max(1, hours_since_start)
    // Without start time, show per-event cost as a proxy
    const perEvent = costSummary.totalCost / costSummary.eventCount;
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
            {agents.map((a) => (
              <StatusDot key={a.sessionId} status="active" pulse size="md" />
            ))}
          </div>
        ) : (
          <p className="mt-2 text-[11px] text-cream-500/50">No agents running</p>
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
          <p className="mt-1 font-mono text-[10px] text-cream-500/50">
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
                <button
                  key={project.id}
                  onClick={() => onProjectClick(project)}
                  className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left transition-colors hover:bg-charcoal-50/20"
                >
                  <span className="text-xs font-medium text-cream-200 truncate">{project.name}</span>
                  <span className="font-mono text-[10px] text-cream-500 tabular-nums">{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
