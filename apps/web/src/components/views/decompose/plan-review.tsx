"use client";

import type { DecompositionPlan, PlannedTask } from "@/lib/types";
import { Card, Badge, Button, SectionHeader, CollapsibleBlock } from "@/components/ui";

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

export function PlanReview({ plan, onApprove, onStartOver, approving = false }: PlanReviewProps) {
  const groups = groupByParallelGroup(plan.tasks);
  const tasksWithDeps = plan.tasks.filter((t) => t.dependsOn.length > 0);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Summary card */}
      <Card className="space-y-3 px-5 py-4">
        <div className="flex items-center gap-2 flex-wrap">
          <h3 className="text-sm font-semibold text-cream-100">Decomposition Plan</h3>
          <Badge variant="teal">{plan.tasks.length} tasks</Badge>
          <Badge variant="default">{groups.length} groups</Badge>
          <Badge variant="muted">{plan.estimatedComplexity}</Badge>
          <Badge variant="muted">{plan.strategy}</Badge>
        </div>
        {plan.rationale && (
          <p className="text-sm text-cream-400 leading-relaxed">{plan.rationale}</p>
        )}
      </Card>

      {/* Warnings */}
      {plan.warnings.length > 0 && (
        <Card className="border-fennec-red-700/30 bg-fennec-red-900/20 px-4 py-3 space-y-1">
          <p className="text-xs font-medium text-fennec-red-300">Warnings</p>
          <ul className="space-y-0.5">
            {plan.warnings.map((w, i) => (
              <li key={i} className="text-sm text-fennec-red-400">{w}</li>
            ))}
          </ul>
        </Card>
      )}

      {/* Task groups */}
      {groups.map(({ group, tasks }) => (
        <section key={group}>
          <SectionHeader
            title={`Group ${group}`}
            count={tasks.length}
            action={
              <span className="text-[11px] text-cream-500/50">
                {group === 1 ? "runs first" : "runs in parallel after dependencies"}
              </span>
            }
          />
          <div className="mt-2 space-y-2">
            {tasks.map((task) => (
              <PlannedTaskCard key={task.id} task={task} />
            ))}
          </div>
        </section>
      ))}

      {/* Dependency summary */}
      {tasksWithDeps.length > 0 && (
        <section>
          <SectionHeader title="Dependencies" />
          <Card className="mt-2 px-4 py-3 space-y-1">
            {tasksWithDeps.map((task) => (
              <div key={task.id} className="flex items-center gap-2 text-xs font-mono text-cream-400">
                {task.dependsOn.map((dep) => (
                  <span key={dep}>{dep}</span>
                ))}
                <span className="text-cream-500/40">&rarr;</span>
                <span className="text-teal-400">{task.id}</span>
              </div>
            ))}
          </Card>
        </section>
      )}

      {/* Actions */}
      <div className="flex items-center justify-between pt-2 pb-4">
        <Button variant="ghost" onClick={onStartOver} disabled={approving}>
          Start Over
        </Button>
        <div className="flex items-center gap-3">
          <span className="text-[11px] text-cream-500/40">
            Creates {plan.tasks.length} tasks + task group + decision log
          </span>
          <Button onClick={onApprove} disabled={approving}>
            {approving ? "Creating..." : "Approve & Create Tasks"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function PlannedTaskCard({ task }: { task: PlannedTask }) {
  return (
    <Card className="px-4 py-3 space-y-2">
      <div className="flex items-start gap-2">
        <span className="shrink-0 font-mono text-[11px] text-cream-500/50">{task.id}</span>
        <span className="flex-1 text-sm font-medium text-cream-200">{task.title}</span>
        <Badge variant={priorityVariant[task.priority] ?? "default"} size="sm">
          {task.priority}
        </Badge>
      </div>

      <p className="text-xs text-cream-400 leading-relaxed">{task.description}</p>

      {/* File scope */}
      <div className="flex flex-wrap items-center gap-1.5">
        {task.fileScope.map((f) => (
          <span
            key={f}
            className="rounded bg-charcoal-50/40 px-1.5 py-0.5 font-mono text-[10px] text-cream-400"
          >
            {f}
          </span>
        ))}
      </div>

      {/* Acceptance criteria */}
      {task.acceptanceCriteria && (
        <CollapsibleBlock title="Acceptance Criteria">
          <p className="text-xs text-cream-500 whitespace-pre-wrap">{task.acceptanceCriteria}</p>
        </CollapsibleBlock>
      )}

      {/* Dependencies */}
      {task.dependsOn.length > 0 && (
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] text-cream-500/40">depends on:</span>
          {task.dependsOn.map((dep) => (
            <span key={dep} className="font-mono text-[10px] text-cream-500">{dep}</span>
          ))}
        </div>
      )}
    </Card>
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
