"use client";

import { use, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useTaskGroups, useTasks } from "@/hooks/use-queries";
import { Pill, EmptyState, SectionHeader, Button } from "@/components/ui";
import { TaskGroupCard } from "@/components/views/groups/task-group-card";
import type { TaskGroup, TaskGroupStatus } from "@/lib/types";

const STATUS_FILTERS: Array<{ label: string; value: TaskGroupStatus | "all" }> = [
  { label: "All", value: "all" },
  { label: "Open", value: "open" },
  { label: "Executing", value: "executing" },
  { label: "Completed", value: "completed" },
  { label: "Failed", value: "failed" },
];

export default function GroupsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState<TaskGroupStatus | "all">("all");

  const queryParams = statusFilter === "all"
    ? { projectId: id }
    : { projectId: id, status: statusFilter };
  const { data: groups = [], isLoading } = useTaskGroups(queryParams);
  const { data: allTasks = [] } = useTasks({ projectId: id });

  // Compute per-group task stats
  const groupStats = useMemo(() => {
    const stats = new Map<string, { total: number; completed: number; failed: number }>();
    for (const task of allTasks) {
      if (!task.groupId) continue;
      const existing = stats.get(task.groupId) ?? { total: 0, completed: 0, failed: 0 };
      existing.total++;
      if (task.status === "done") existing.completed++;
      if (task.status === "closed") existing.failed++;
      stats.set(task.groupId, existing);
    }
    return stats;
  }, [allTasks]);

  function handleGroupClick(group: TaskGroup) {
    router.push(`/projects/${id}/groups/${group.id}`);
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto max-w-5xl space-y-6 px-6 py-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <SectionHeader title="Task Groups" count={groups.length} />
          <Link href={`/projects/${id}/decompose`}>
            <Button size="sm" variant="secondary">New Group</Button>
          </Link>
        </div>

        {/* Filter pills */}
        <div className="flex items-center gap-1.5">
          {STATUS_FILTERS.map((f) => (
            <Pill
              key={f.value}
              active={statusFilter === f.value}
              onClick={() => setStatusFilter(f.value)}
            >
              {f.label}
            </Pill>
          ))}
        </div>

        {/* Grid */}
        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="h-40 animate-pulse rounded-xl border border-charcoal-50/20 bg-charcoal-200"
              />
            ))}
          </div>
        ) : groups.length === 0 ? (
          <EmptyState
            title="No task groups yet"
            description={
              statusFilter === "all"
                ? "Create a group by decomposing your intent into tasks."
                : `No groups with status "${statusFilter}" found.`
            }
            action={
              statusFilter === "all" ? (
                <Link href={`/projects/${id}/decompose`}>
                  <Button size="sm" variant="secondary">Decompose Intent</Button>
                </Link>
              ) : undefined
            }
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {groups.map((group) => {
              const stats = groupStats.get(group.id);
              return (
                <TaskGroupCard
                  key={group.id}
                  group={group}
                  taskCount={stats?.total ?? 0}
                  completedCount={stats?.completed ?? 0}
                  failedCount={stats?.failed ?? 0}
                  onClick={handleGroupClick}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
