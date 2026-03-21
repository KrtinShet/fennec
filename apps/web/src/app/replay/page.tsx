"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useProjects, useTasks } from "@/hooks/use-queries";
import { relativeTime } from "@/lib/format";
import { Card, Badge, Pill, EmptyState, Skeleton, SectionHeader, StatusDot } from "@/components/ui";
import { api } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import type { AgentSession, Task } from "@/lib/types";

/* ─── Types ─────────────────────────────────────────────── */

type OutcomeFilter = "all" | "completed" | "errored" | "active";

/* ─── Session Card ──────────────────────────────────────── */

function SessionCard({
  session,
  task,
  projectName,
}: {
  session: AgentSession;
  task: Task | undefined;
  projectName: string;
}) {
  const durationMs = session.endedAt
    ? new Date(session.endedAt).getTime() - new Date(session.startedAt).getTime()
    : Date.now() - new Date(session.startedAt).getTime();

  const durationStr = durationMs < 60_000
    ? `${Math.round(durationMs / 1000)}s`
    : `${Math.round(durationMs / 60_000)}m`;

  const outcomeVariant =
    session.status === "completed" ? "teal" as const :
    session.status === "errored" ? "red" as const :
    session.status === "active" ? "teal" as const :
    "muted" as const;

  return (
    <Link href={`/replay/${session.id}`}>
      <Card hover className="px-4 py-3">
        <div className="flex items-start gap-3">
          <StatusDot
            status={
              session.status === "completed" ? "completed" :
              session.status === "errored" ? "errored" :
              session.status === "active" ? "active" :
              "idle"
            }
            pulse={session.status === "active"}
          />

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="text-sm font-medium text-text-primary truncate">
                {task?.title ?? `Session ${session.id.slice(0, 8)}`}
              </p>
              <Badge variant={outcomeVariant} size="sm">
                {session.status}
              </Badge>
            </div>
            <div className="mt-1 flex items-center gap-3 text-[10px] text-text-muted">
              <span>{projectName}</span>
              <span>&middot;</span>
              <span className="font-mono">{session.agentPlugin}</span>
              <span>&middot;</span>
              <span className="tabular-nums">{durationStr}</span>
            </div>
          </div>

          <span className="shrink-0 text-[10px] text-text-muted/40 font-mono tabular-nums">
            {relativeTime(session.startedAt)}
          </span>
        </div>
      </Card>
    </Link>
  );
}

/* ─── Replay List Page ──────────────────────────────────── */

export default function ReplayListPage() {
  const { data: projects } = useProjects();
  const { data: tasks } = useTasks();
  const [outcomeFilter, setOutcomeFilter] = useState<OutcomeFilter>("all");
  const [projectFilter, setProjectFilter] = useState<string | null>(null);

  const projectList = projects ?? [];
  const taskList = tasks ?? [];

  // Gather sessions from all tasks
  const { data: allSessions, isLoading } = useQuery({
    queryKey: ["all-sessions", taskList.map((t) => t.id)],
    queryFn: async () => {
      if (taskList.length === 0) return [];
      const results = await Promise.allSettled(
        taskList.map((t) => api.tasks.listSessions(t.id)),
      );
      const sessions: (AgentSession & { _projectId: string })[] = [];
      results.forEach((result, idx) => {
        if (result.status === "fulfilled") {
          const task = taskList[idx];
          if (task) {
            for (const s of result.value) {
              sessions.push({ ...s, _projectId: task.projectId });
            }
          }
        }
      });
      // Sort newest first
      sessions.sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
      return sessions;
    },
    enabled: taskList.length > 0,
  });

  const sessionList = allSessions ?? [];

  const projectMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of projectList) map.set(p.id, p.name);
    return map;
  }, [projectList]);

  const filteredSessions = useMemo(() => {
    let list = [...sessionList];
    if (outcomeFilter !== "all") {
      list = list.filter((s) => s.status === outcomeFilter);
    }
    if (projectFilter) {
      list = list.filter((s) => (s as AgentSession & { _projectId: string })._projectId === projectFilter);
    }
    return list;
  }, [sessionList, outcomeFilter, projectFilter]);

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto max-w-4xl space-y-5 px-6 py-6">
        <SectionHeader title="Agent Replay" count={filteredSessions.length} />

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <Pill active={outcomeFilter === "all"} onClick={() => setOutcomeFilter("all")}>All</Pill>
          <Pill active={outcomeFilter === "completed"} onClick={() => setOutcomeFilter("completed")}>Completed</Pill>
          <Pill active={outcomeFilter === "errored"} onClick={() => setOutcomeFilter("errored")}>Errored</Pill>
          <Pill active={outcomeFilter === "active"} onClick={() => setOutcomeFilter("active")}>Active</Pill>

          {projectList.length > 1 && (
            <>
              <span className="mx-2 h-4 w-px bg-border-subtle" />
              <Pill active={!projectFilter} onClick={() => setProjectFilter(null)}>All Projects</Pill>
              {projectList.map((p) => (
                <Pill key={p.id} active={projectFilter === p.id} onClick={() => setProjectFilter(p.id)}>
                  {p.name}
                </Pill>
              ))}
            </>
          )}
        </div>

        {/* List */}
        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <Card key={i} className="h-16 p-4">
                <Skeleton className="h-full w-full" />
              </Card>
            ))}
          </div>
        ) : filteredSessions.length === 0 ? (
          <EmptyState
            title="No agent sessions found"
            description="Agent sessions will appear here after tasks are executed."
          />
        ) : (
          <div className="space-y-1.5">
            {filteredSessions.map((session) => {
              const task = taskList.find((t) => t.id === session.taskId);
              const projectName = projectMap.get(
                (session as AgentSession & { _projectId: string })._projectId,
              ) ?? "Unknown";
              return (
                <SessionCard
                  key={session.id}
                  session={session}
                  task={task}
                  projectName={projectName}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
