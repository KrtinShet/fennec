"use client";

import { useState } from "react";
import type { DecompositionPlan, PlannedTask } from "@/lib/types";
import { Card, Badge, Button, CollapsibleBlock } from "@/components/ui";

interface PlanReviewProps {
  plan: DecompositionPlan;
  onApprove: () => void;
  onStartOver: () => void;
  approving?: boolean;
}

const priorityVariant: Record<string, "teal" | "default" | "red"> = {
  low: "default",
  medium: "teal",
  high: "red",
};

const priorityIcon: Record<string, string> = {
  low: "minus",
  medium: "equal",
  high: "up",
};

function PriorityIcon({ priority }: { priority: string }) {
  switch (priorityIcon[priority]) {
    case "up":
      return (
        <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
          <line x1="12" y1="19" x2="12" y2="5" />
          <polyline points="5 12 12 5 19 12" />
        </svg>
      );
    case "equal":
      return (
        <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
          <line x1="5" y1="9" x2="19" y2="9" />
          <line x1="5" y1="15" x2="19" y2="15" />
        </svg>
      );
    default:
      return (
        <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
      );
  }
}

export function PlanReview({ plan, onApprove, onStartOver, approving = false }: PlanReviewProps) {
  const groups = groupByParallelGroup(plan.tasks);
  const totalFiles = new Set(plan.tasks.flatMap((t) => t.fileScope)).size;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Hero summary */}
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-500/15 ring-1 ring-teal-500/30">
            <svg className="h-5 w-5 text-teal-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          </div>
          <div>
            <h2 className="text-base font-semibold text-text-primary">Decomposition Plan Ready</h2>
            <p className="text-xs text-text-muted">Review the proposed tasks, then approve to create them</p>
          </div>
        </div>

        {/* Metric cards */}
        <div className="grid grid-cols-4 gap-2">
          <MetricCard label="Tasks" value={plan.tasks.length} />
          <MetricCard label="Groups" value={groups.length} />
          <MetricCard label="Files" value={totalFiles} />
          <MetricCard label="Complexity" value={plan.estimatedComplexity} />
        </div>
      </div>

      {/* Rationale */}
      {plan.rationale && (
        <Card className="px-4 py-3">
          <div className="flex items-start gap-2.5">
            <svg className="h-4 w-4 shrink-0 text-text-muted/40 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="16" x2="12" y2="12" />
              <line x1="12" y1="8" x2="12.01" y2="8" />
            </svg>
            <p className="text-sm text-text-secondary leading-relaxed">{plan.rationale}</p>
          </div>
        </Card>
      )}

      {/* Warnings */}
      {plan.warnings.length > 0 && (
        <div className="rounded-lg border border-amber-600/30 bg-amber-900/10 px-4 py-3 space-y-2">
          <div className="flex items-center gap-2">
            <svg className="h-4 w-4 text-amber-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            <span className="text-xs font-medium text-amber-300">{plan.warnings.length} Warning{plan.warnings.length !== 1 ? "s" : ""}</span>
          </div>
          <ul className="space-y-1 pl-6">
            {plan.warnings.map((w, i) => (
              <li key={i} className="text-xs text-amber-400/80 leading-relaxed">{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Task groups */}
      {groups.map(({ group, tasks }, gi) => (
        <section key={group} className="space-y-2">
          <div className="flex items-center gap-3">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-bg-sunken text-[10px] font-bold text-text-secondary tabular-nums">
              {group}
            </div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-medium text-text-primary">
                {gi === 0 ? "Foundation" : `Parallel Group ${group}`}
              </h3>
              <Badge variant="muted" size="sm">{tasks.length} task{tasks.length !== 1 ? "s" : ""}</Badge>
            </div>
            <span className="ml-auto text-[10px] text-text-muted/40">
              {gi === 0 ? "runs first" : "runs in parallel"}
            </span>
          </div>

          <div className="space-y-2 pl-3 border-l-2 border-border-subtle">
            {tasks.map((task) => (
              <PlannedTaskCard key={task.id} task={task} />
            ))}
          </div>
        </section>
      ))}

      {/* Dependency graph (visual) */}
      <DependencyGraph tasks={plan.tasks} />

      {/* Sticky action bar */}
      <div className="sticky bottom-0 -mx-6 flex items-center justify-between rounded-t-xl border border-border-default bg-bg-page/95 backdrop-blur-sm px-5 py-3">
        <Button variant="ghost" size="sm" onClick={onStartOver} disabled={approving}>
          Start Over
        </Button>
        <div className="flex items-center gap-4">
          <span className="text-[11px] text-text-muted/40 hidden sm:inline">
            {plan.tasks.length} tasks + task group + decision log
          </span>
          <Button onClick={onApprove} disabled={approving}>
            {approving ? (
              <span className="flex items-center gap-2">
                <svg className="h-3.5 w-3.5 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                </svg>
                Creating...
              </span>
            ) : (
              "Approve & Create Tasks"
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}

function MetricCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg border border-border-subtle bg-bg-surface/30 px-3 py-2 text-center">
      <p className="font-mono text-lg font-semibold text-text-primary tabular-nums">{value}</p>
      <p className="text-[10px] text-text-muted/50">{label}</p>
    </div>
  );
}

function PlannedTaskCard({ task }: { task: PlannedTask }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <Card
      className="px-4 py-3 space-y-2 cursor-pointer transition-colors hover:border-border-default"
      onClick={() => setExpanded(!expanded)}
    >
      {/* Header */}
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 shrink-0 rounded bg-bg-sunken px-1.5 py-0.5 font-mono text-[10px] font-medium text-text-muted/60 tabular-nums">
          {task.id}
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-text-primary leading-snug">{task.title}</p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <Badge variant={priorityVariant[task.priority] ?? "default"} size="sm">
            <span className="flex items-center gap-1">
              <PriorityIcon priority={task.priority} />
              {task.priority}
            </span>
          </Badge>
          <svg
            className={`h-3.5 w-3.5 text-text-muted/30 transition-transform duration-200 ${expanded ? "rotate-180" : ""}`}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </div>
      </div>

      {/* File scope — always visible */}
      <div className="flex flex-wrap items-center gap-1">
        <svg className="h-3 w-3 text-text-muted/30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
          <polyline points="14 2 14 8 20 8" />
        </svg>
        {task.fileScope.map((f) => (
          <span
            key={f}
            className="rounded-md bg-bg-sunken px-1.5 py-0.5 font-mono text-[10px] text-text-secondary/80"
          >
            {f}
          </span>
        ))}
      </div>

      {/* Expanded content */}
      {expanded && (
        <div className="space-y-2.5 pt-1 border-t border-border-subtle animate-fade-in" onClick={(e) => e.stopPropagation()}>
          <p className="text-xs text-text-secondary leading-relaxed">{task.description}</p>

          {task.acceptanceCriteria && (
            <CollapsibleBlock title="Acceptance Criteria" defaultOpen>
              <p className="text-xs text-text-muted whitespace-pre-wrap leading-relaxed">{task.acceptanceCriteria}</p>
            </CollapsibleBlock>
          )}

          {task.dependsOn.length > 0 && (
            <div className="flex items-center gap-1.5">
              <svg className="h-3 w-3 text-text-muted/30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 18l6-6-6-6" />
              </svg>
              <span className="text-[10px] text-text-muted/40">Depends on:</span>
              {task.dependsOn.map((dep) => (
                <span key={dep} className="rounded bg-teal-500/10 px-1.5 py-0.5 font-mono text-[10px] text-teal-400">
                  {dep}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

function DependencyGraph({ tasks }: { tasks: PlannedTask[] }) {
  const tasksWithDeps = tasks.filter((t) => t.dependsOn.length > 0);
  if (tasksWithDeps.length === 0) return null;

  return (
    <CollapsibleBlock
      title={`Dependency Graph (${tasksWithDeps.length} connection${tasksWithDeps.length !== 1 ? "s" : ""})`}
    >
      <div className="space-y-1.5 py-1">
        {tasksWithDeps.map((task) => (
          <div key={task.id} className="flex items-center gap-2 text-xs">
            <div className="flex items-center gap-1">
              {task.dependsOn.map((dep, di) => (
                <span key={dep} className="flex items-center gap-1">
                  {di > 0 && <span className="text-text-muted/20">+</span>}
                  <span className="rounded bg-bg-sunken px-1.5 py-0.5 font-mono text-[10px] text-text-secondary">{dep}</span>
                </span>
              ))}
            </div>
            <svg className="h-3 w-5 text-text-muted/30" viewBox="0 0 20 12" fill="none" stroke="currentColor" strokeWidth={1.5}>
              <line x1="0" y1="6" x2="14" y2="6" />
              <polyline points="11 3 14 6 11 9" />
            </svg>
            <span className="rounded bg-teal-500/10 px-1.5 py-0.5 font-mono text-[10px] text-teal-400">{task.id}</span>
            <span className="text-text-muted/40 truncate">{task.title}</span>
          </div>
        ))}
      </div>
    </CollapsibleBlock>
  );
}

function groupByParallelGroup(tasks: PlannedTask[]): Array<{ group: number; tasks: PlannedTask[] }> {
  const map = new Map<number, PlannedTask[]>();
  for (const task of tasks) {
    const list = map.get(task.parallelGroup) ?? [];
    list.push(task);
    map.set(task.parallelGroup, list);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a - b)
    .map(([group, tasks]) => ({ group, tasks }));
}
