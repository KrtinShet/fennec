"use client";

import { use, useCallback, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useProject, useTasks, useAgents, useIdeas, useProposals, useCostSummary, useDecisions } from "@/hooks/use-queries";
import { usePanelState } from "@/hooks/use-panel";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import type { AgentHandle, Task } from "@/lib/types";
import { formatUsd, relativeTime } from "@/lib/format";
import { Card, Metric, SectionHeader, EmptyState, StatusDot, Button, Skeleton } from "@/components/ui";
import { SDLCPipeline } from "@/components/views/project-cockpit/sdlc-pipeline";

function formatUptime(startedAt: number): string {
  const seconds = Math.floor((Date.now() - startedAt) / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (minutes < 60) return `${minutes}m ${secs}s`;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hours}h ${mins}m`;
}

export default function ProjectOverviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const queryClient = useQueryClient();
  const { openPanel } = usePanelState();
  const { data: project } = useProject(id);
  const { data: tasks } = useTasks({ projectId: id });
  const { data: agents } = useAgents();
  const { data: ideas } = useIdeas({ projectId: id });
  const { data: proposals } = useProposals({ projectId: id });
  const { data: costSummary } = useCostSummary(id);
  const { data: decisions } = useDecisions(id);
  const toast = useToast();
  const [scanning, setScanning] = useState(false);

  const handleScan = useCallback(async () => {
    setScanning(true);
    try {
      await api.projects.scan(id);
      void queryClient.invalidateQueries({ queryKey: ["projects", id] });
      toast.success("Project scanned");
    } catch {
      toast.error("Scan failed");
    } finally {
      setScanning(false);
    }
  }, [id, queryClient, toast]);

  const handleStageClick = useCallback((stage: string) => {
    switch (stage) {
      case "ideas":
      case "elaborating":
        router.push(`/projects/${id}/ideas`);
        break;
      case "proposals":
        router.push(`/projects/${id}/proposals`);
        break;
      default:
        router.push(`/projects/${id}/board`);
        break;
    }
  }, [id, router]);

  if (!project) {
    return (
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-6xl space-y-6 px-6 py-6">
          <div className="flex items-center gap-6">
            {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-14 flex-1" />)}
          </div>
          <Skeleton className="h-10 w-80" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      </div>
    );
  }

  const taskList = tasks ?? [];
  const ideaList = ideas ?? [];
  const proposalList = proposals ?? [];
  const agentList = (agents ?? []).filter(
    (a) => a.taskId && taskList.some((t) => t.id === a.taskId),
  );
  const decisionList = decisions ?? [];
  const recentDecisions = decisionList.slice(0, 5);
  const scanResult = project.config?.["scanResult"] as Record<string, unknown> | undefined;

  // Attention items
  const stuckTasks = taskList.filter((t) => {
    if (t.status !== "in_progress") return false;
    const updated = new Date(t.updatedAt).getTime();
    return Date.now() - updated > 60 * 60 * 1000; // >1 hour
  });
  const pendingProposals = proposalList.filter((p) => p.status === "pending");
  const hasAttention = stuckTasks.length > 0 || pendingProposals.length > 0;

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto max-w-6xl space-y-6 px-6 py-6">
        {/* 0. Attention Required */}
        {hasAttention && (
          <section>
            <Card className="border-amber-500/30 bg-amber-500/5 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-400 mb-2">
                Attention Required
              </p>
              <div className="space-y-1.5">
                {stuckTasks.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center gap-2 cursor-pointer hover:bg-amber-500/5 rounded px-2 py-1 -mx-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
                    onClick={() => openPanel("task-detail", { taskId: t.id })}
                  >
                    <span className="inline-block h-1.5 w-1.5 rounded-full bg-amber-400 shrink-0" />
                    <span className="text-sm text-text-primary truncate flex-1 min-w-0">{t.title}</span>
                    <span className="text-[10px] text-amber-400 font-medium shrink-0">Stuck &gt;1h</span>
                  </div>
                ))}
                {pendingProposals.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center gap-2 cursor-pointer hover:bg-amber-500/5 rounded px-2 py-1 -mx-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
                    onClick={() => router.push(`/projects/${id}/proposals`)}
                  >
                    <span className="inline-block h-1.5 w-1.5 rounded-full bg-amber-400 shrink-0" />
                    <span className="text-sm text-text-primary truncate flex-1 min-w-0">{p.title}</span>
                    <span className="text-[10px] text-amber-400 font-medium shrink-0">Awaiting review</span>
                  </div>
                ))}
              </div>
            </Card>
          </section>
        )}

        {/* 1. Stats bar */}
        <section>
          <div className="flex items-center gap-6">
            <Metric label="Tasks" value={taskList.length} />
            <Metric label="Active Agents" value={agentList.length} accent="teal" />
            <Metric label="Open Ideas" value={ideaList.filter((i) => i.status === "open").length} />
            <Metric label="Proposals" value={proposalList.filter((p) => p.status === "pending").length} />
            <Metric
              label="Cost"
              value={costSummary ? formatUsd(costSummary.totalCost) : "$0.00"}
              accent="red"
            />
          </div>
        </section>

        {/* 2. Chat Hero */}
        <section>
          <ChatHeroWidget projectId={id} />
          <div className="mt-3 flex items-center gap-2 flex-wrap">
            <Link href={`/projects/${id}/board`}><Button size="sm" variant="ghost">Board</Button></Link>
            <Button size="sm" variant="ghost" onClick={() => openPanel("create-task", { projectId: id })}>+ Task</Button>
            <Link href={`/projects/${id}/ideas`}><Button size="sm" variant="ghost">Ideas</Button></Link>
            <Link href={`/projects/${id}/decompose`}><Button size="sm" variant="secondary">Decompose</Button></Link>
            <Button size="sm" variant="ghost" onClick={() => void handleScan()} disabled={scanning}>{scanning ? "Scanning..." : "Scan Project"}</Button>
          </div>
        </section>

        {/* 3. Tech Stack */}
        {scanResult && (
          <section>
            <SectionHeader title="Tech Stack" />
            <Card className="mt-3 px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                {!!scanResult["packageManager"] && (
                  <span className="rounded-full bg-teal-500/15 px-2.5 py-0.5 text-[11px] font-medium text-teal-300">
                    {String(scanResult["packageManager"])}
                  </span>
                )}
                {!!scanResult["testFramework"] && (
                  <span className="rounded-full bg-text-muted/10 px-2.5 py-0.5 text-[11px] font-medium text-text-secondary">
                    {String(scanResult["testFramework"])}
                  </span>
                )}
                {Array.isArray(scanResult["buildTools"]) && (scanResult["buildTools"] as string[]).map((tool) => (
                  <span key={tool} className="rounded-full bg-bg-sunken px-2.5 py-0.5 text-[11px] font-medium text-text-secondary">
                    {tool}
                  </span>
                ))}
                {Array.isArray(scanResult["frameworks"]) && (scanResult["frameworks"] as string[]).map((fw) => (
                  <span key={fw} className="rounded-full bg-teal-500/10 px-2.5 py-0.5 text-[11px] font-medium text-teal-400">
                    {fw}
                  </span>
                ))}
                {!!scanResult["monorepo"] && (
                  <span className="rounded-full bg-text-muted/10 px-2.5 py-0.5 text-[11px] font-medium text-text-secondary">
                    monorepo
                  </span>
                )}
              </div>
              {!!scanResult["scannedAt"] && (
                <p className="mt-2 text-[10px] text-text-muted/40">
                  Last scanned {relativeTime(String(scanResult["scannedAt"]))}
                </p>
              )}
            </Card>
          </section>
        )}

        {/* 4. SDLC Pipeline */}
        <section>
          <SectionHeader title="SDLC Pipeline" />
          <Card className="mt-3 px-4 py-3 overflow-x-auto">
            <SDLCPipeline
              ideas={ideaList}
              proposals={proposalList}
              tasks={taskList}
              onStageClick={handleStageClick}
            />
          </Card>
        </section>

        {/* 5. Recent Tasks */}
        {taskList.length > 0 && (
          <section>
            <SectionHeader
              title="Recent Tasks"
              count={taskList.length}
              action={<Link href={`/projects/${id}/board`} className="text-[11px] text-teal-400 hover:text-teal-300 transition-colors">View board</Link>}
            />
            <div className="mt-3 space-y-1">
              {taskList.slice(0, 5).map((task) => (
                <Card
                  key={task.id}
                  hover
                  className="flex items-center gap-3 px-4 py-2.5"
                  onClick={() => openPanel("task-detail", { taskId: task.id })}
                >
                  <StatusDot
                    status={task.status === "in_progress" ? "active" : task.status === "done" ? "completed" : "pending"}
                    pulse={task.status === "in_progress"}
                    size="sm"
                  />
                  <span className="flex-1 min-w-0 text-sm text-text-primary truncate">{task.title}</span>
                  <span className="shrink-0 text-[10px] text-text-muted/40 font-mono tabular-nums">
                    {relativeTime(task.createdAt)}
                  </span>
                </Card>
              ))}
            </div>
          </section>
        )}

        {/* 6. Active Agents */}
        {agentList.length > 0 && (
          <section>
            <SectionHeader title="Active Agents" count={agentList.length} action={<Link href={`/projects/${id}/agents`} className="text-[11px] text-teal-400 hover:text-teal-300 transition-colors">View all</Link>} />
            <div className="mt-3 space-y-1.5">
              {agentList.map((handle) => (
                <AgentCard
                  key={handle.sessionId}
                  handle={handle}
                  task={taskList.find((t) => t.id === handle.taskId)}
                  onInspect={() => openPanel("agent-theater", { sessionId: handle.sessionId })}
                />
              ))}
            </div>
          </section>
        )}

        {/* 7. Recent Decisions */}
        <section>
          <SectionHeader title="Recent Decisions" count={recentDecisions.length} action={<Link href={`/projects/${id}/decisions`} className="text-[11px] text-teal-400 hover:text-teal-300 transition-colors">View all</Link>} />
          <div className="mt-3 space-y-1.5">
            {recentDecisions.length === 0 ? (
              <Card className="px-4 py-8">
                <EmptyState title="No decisions logged" description="Decisions are automatically logged when proposals are approved or decompositions are created" />
              </Card>
            ) : (
              recentDecisions.map((decision) => (
                <Card key={decision.id} className="px-4 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-text-primary truncate">
                        {decision.title}
                      </p>
                      {decision.rationale && (
                        <p className="mt-0.5 text-xs text-text-muted line-clamp-2">
                          {decision.rationale}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-text-muted/40 tabular-nums">
                      {relativeTime(decision.createdAt)}
                    </span>
                  </div>
                </Card>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

/* ─── Agent Card (with guarded Kill) ──────────────────────── */

function AgentCard({
  handle,
  task,
  onInspect,
}: {
  handle: AgentHandle;
  task: Task | undefined;
  onInspect: () => void;
}) {
  const [confirmKill, setConfirmKill] = useState(false);
  const elapsed = handle.startedAt ? formatUptime(handle.startedAt) : "--";

  function handleKill(e: React.MouseEvent) {
    e.stopPropagation();
    if (!confirmKill) {
      setConfirmKill(true);
      // Auto-reset confirmation after 3s
      setTimeout(() => setConfirmKill(false), 3000);
      return;
    }
    void api.agents.kill(handle.sessionId);
  }

  return (
    <Card
      className="flex items-center gap-3 px-4 py-3 hover:bg-bg-surface/80 transition-colors"
      onClick={onInspect}
    >
      <StatusDot status="active" pulse />
      <span className="font-mono text-xs text-text-primary truncate">
        {handle.sessionId.slice(0, 12)}
      </span>
      {task && (
        <span className="text-xs text-text-muted truncate flex-1 min-w-0">
          {task.title}
        </span>
      )}
      <span className="font-mono text-[10px] text-text-muted/40 tabular-nums shrink-0">
        {elapsed}
      </span>
      <button
        onClick={handleKill}
        className={`shrink-0 rounded px-2.5 py-1 text-xs font-medium transition-all duration-150 cursor-pointer ${
          confirmKill
            ? "bg-fennec-red-500 text-white animate-pulse"
            : "bg-fennec-red-500/10 text-fennec-red-400 hover:bg-fennec-red-500/20 border border-fennec-red-500/20"
        }`}
      >
        {confirmKill ? "Confirm kill?" : "Kill"}
      </button>
    </Card>
  );
}

/* ─── Chat Hero Widget ─────────────────────────────────────── */

function ChatHeroWidget({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [value, setValue] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) {
      router.push(`/projects/${projectId}/chat`);
      return;
    }
    router.push(`/projects/${projectId}/chat?message=${encodeURIComponent(trimmed)}`);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex items-center gap-3 rounded-xl border border-border-default bg-bg-surface px-4 py-3 shadow-sm hover:border-teal-500/30 transition-colors focus-within:border-teal-500/50"
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="shrink-0 text-text-muted/50"
      >
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
      <input
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Tell Fennec what to build..."
        className="flex-1 bg-transparent text-sm text-text-primary placeholder:text-text-muted/40 outline-none"
      />
      <button
        type="submit"
        className="shrink-0 rounded-lg bg-fennec-red-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-fennec-red-600 transition-colors cursor-pointer"
      >
        Chat →
      </button>
    </form>
  );
}
