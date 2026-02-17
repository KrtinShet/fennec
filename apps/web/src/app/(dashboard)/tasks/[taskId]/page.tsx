"use client";

import { useMemo } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Bot,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  DollarSign,
  Eye,
  FileCode2,
  GitBranch,
  Layers,
  MessageSquare,
  Play,
  RotateCcw,
  Terminal,
  XCircle,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ModelBadge } from "@/components/model-selector";
import { HarnessBadge } from "@/components/agent-harness-selector";
import { PullCommandCard } from "@/components/pull-command-card";
import { VersionTimeline } from "@/components/version-timeline";
import { VisualPreview } from "@/components/visual-preview";
import { ChatPanel } from "@/components/thread/chat-panel";
import { cn } from "@/lib/utils";
import { useGetWorkspaces } from "@/api/workspace";
import { useGetTasks } from "@/api/task";
import { useProject } from "@/contexts/project-context";
import { useGetProjects } from "@/api/project";
import type { Version } from "@/types/version";
import type { AgentRun } from "@/types/agent";
import {
  Task,
  STATUS_LABELS,
  STATUS_COLORS,
  PRIORITY_COLORS,
} from "@/types/task";

// ─── Helpers ────────────────────────────────────────────────────────────────

function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "--";
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getAgentLabel(target?: string): string {
  if (!target) return "";
  switch (target) {
    case "claude":
      return "Claude Code";
    case "gemini":
      return "Gemini CLI";
    case "codex":
      return "Codex";
    case "amp":
      return "Amp";
    case "opencode":
      return "OpenCode";
    default:
      return target;
  }
}

function formatElapsed(ms: number): string {
  const sec = Math.floor(ms / 1000);
  const min = Math.floor(sec / 60);
  const s = sec % 60;
  return min > 0 ? `${min}m ${s}s` : `${s}s`;
}

// ═══════════════════════════════════════════════════════════════════════════
// Component
// ═══════════════════════════════════════════════════════════════════════════

export default function TaskDetailPage() {
  const params = useParams<{ taskId: string }>();
  const taskId = params.taskId;

  const { workspaces } = useGetWorkspaces();
  const currentWorkspace = workspaces[0] ?? null;
  const { currentProject } = useProject();
  const projectId = currentProject?.id ?? "";
  const workspaceId = currentWorkspace?.id ?? "";
  const { tasks, tasksLoading: loading } = useGetTasks(projectId, workspaceId);

  // Find task from loaded tasks
  const task = useMemo(() => {
    const found = tasks.find((t) => t.id === taskId);
    if (found) return found as Task;
    return undefined;
  }, [tasks, taskId]);

  // Project lookup
  const { projects: projectsList } = useGetProjects(workspaceId);
  const projectName = useMemo(() => {
    if (!task) return null;
    return projectsList.find((p) => p.id === task.project_id)?.name ?? null;
  }, [task, projectsList]);

  // Agent run (populated via real-time events when available)
  const agentRun = useMemo((): AgentRun | null => {
    return null;
  }, []);

  // Sprint lookup
  const sprintName = useMemo(() => {
    if (!task) return null;
    // Simple lookup: check if task source is "sprint"
    return task.source === "sprint" ? "Auth System v1" : null;
  }, [task]);

  // Dependencies & blockers
  const depTasks = useMemo(() => {
    if (!task || task.deps.length === 0) return [];
    return task.deps.map((depId) => {
      const t = tasks.find((mt) => mt.id === depId);
      return t
        ? { id: t.id, title: t.title, status: t.status }
        : { id: depId, title: depId, status: "pending" as const };
    });
  }, [task, tasks]);

  const blockerTasks = useMemo(() => {
    if (!task) return [];
    return tasks
      .filter((t) => t.deps.includes(task.id))
      .map((t) => ({
        id: t.id,
        title: t.title,
        status: t.status,
      }));
  }, [task, tasks]);

  const taskVersions: Version[] = []; // TODO: fetch from API

  // Loading state
  if (loading && !task) {
    return (
      <div className="flex flex-col h-full">
        <div className="border-b border-border/50 px-4 py-3 md:px-6 md:py-4">
          <Skeleton className="h-4 w-32 mb-3" />
          <Skeleton className="h-7 w-64 mb-2" />
          <div className="flex gap-2">
            <Skeleton className="h-5 w-16 rounded-full" />
            <Skeleton className="h-5 w-16 rounded-full" />
            <Skeleton className="h-5 w-20 rounded-full" />
          </div>
        </div>
        <div className="flex-1 p-4 md:p-6 grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-6">
          <div className="space-y-6">
            <Skeleton className="h-32 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-48 rounded-xl" />
          </div>
          <div className="space-y-4">
            <Skeleton className="h-28 rounded-xl" />
            <Skeleton className="h-36 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  // Not found
  if (!task) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4">
        <XCircle className="h-10 w-10 text-muted-foreground" />
        <div className="text-center space-y-1">
          <p className="text-sm font-medium">Task not found</p>
          <p className="text-xs text-muted-foreground">
            The task &quot;{taskId}&quot; does not exist in this workspace.
          </p>
        </div>
        <Link href="/tasks">
          <Button variant="outline" size="sm" className="gap-1.5">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Tasks
          </Button>
        </Link>
      </div>
    );
  }

  const agentLabel = getAgentLabel(task.execution_target);
  const isDone = task.status === "done";

  return (
    <div className="flex flex-col h-full overflow-y-auto">
      {/* Header */}
      <div className="border-b border-border/50 px-4 py-3 md:px-6 md:py-4 space-y-3">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Link
            href="/tasks"
            className="hover:text-foreground transition-colors flex items-center gap-1"
          >
            <ArrowLeft className="h-3 w-3" />
            Tasks
          </Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-foreground truncate max-w-[300px]">
            {task.title}
          </span>
        </div>

        {/* Title & badges */}
        <div className="space-y-2">
          <h1 className="text-xl font-semibold text-foreground">
            {task.title}
          </h1>
          <div className="flex items-center gap-2 flex-wrap">
            <Badge
              className={cn(
                "text-[10px] px-2 py-0.5 rounded-full",
                STATUS_COLORS[task.status],
              )}
              variant="outline"
            >
              {STATUS_LABELS[task.status]}
            </Badge>
            <Badge
              className={cn(
                "text-[10px] px-2 py-0.5 rounded-full",
                PRIORITY_COLORS[task.priority],
              )}
              variant="outline"
            >
              {task.priority}
            </Badge>
            {agentLabel && (
              <Badge
                variant="outline"
                className="text-[10px] px-2 py-0.5 rounded-full border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300"
              >
                <Bot className="h-2.5 w-2.5 mr-1" />
                {agentLabel}
              </Badge>
            )}
            <ModelBadge modelId={task.model} />
            <HarnessBadge harnessId={task.agentHarness} />
            {task.cost_usd != null && task.cost_usd > 0 && (
              <span className="flex items-center gap-0.5 text-xs text-emerald-600 dark:text-emerald-400 font-mono">
                <DollarSign className="h-3 w-3" />
                {task.cost_usd.toFixed(2)}
              </span>
            )}
          </div>
        </div>

        {/* Open in Terminal */}
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5 mt-2"
          onClick={() => {
            window.dispatchEvent(
              new CustomEvent("fennec:open-terminal", {
                detail: { taskId: task.id, title: task.title },
              }),
            );
          }}
        >
          <Terminal className="h-3.5 w-3.5" />
          Open in Terminal
        </Button>
      </div>

      {/* Two-column layout */}
      <div className="flex-1 p-4 md:p-6 grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-6 items-start">
        {/* Left column - main content */}
        <div className="min-w-0">
          <Tabs defaultValue="overview" className="w-full">
            <TabsList className="w-full justify-start">
              <TabsTrigger value="overview" className="gap-1.5 text-xs">
                <Layers className="h-3 w-3" />
                Overview
              </TabsTrigger>
              <TabsTrigger value="code" className="gap-1.5 text-xs">
                <FileCode2 className="h-3 w-3" />
                Code
              </TabsTrigger>
              <TabsTrigger value="versions" className="gap-1.5 text-xs">
                <Eye className="h-3 w-3" />
                Versions
                <span className="text-[9px] font-mono text-muted-foreground/60 ml-0.5">
                  {taskVersions.length}
                </span>
              </TabsTrigger>
              <TabsTrigger value="agent" className="gap-1.5 text-xs">
                <MessageSquare className="h-3 w-3" />
                Agent
                {task.status === "running" && (
                  <span className="h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse" />
                )}
              </TabsTrigger>
            </TabsList>

            {/* Overview Tab */}
            <TabsContent value="overview" className="space-y-6">
              {/* Description */}
              {task.description && (
                <section>
                  <h2 className="text-sm font-medium text-muted-foreground mb-2 flex items-center gap-1.5">
                    <Layers className="h-3.5 w-3.5" />
                    Description
                  </h2>
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">
                    {task.description}
                  </p>
                </section>
              )}

              {/* Acceptance Criteria */}
              {task.criteria.length > 0 && (
                <section>
                  <h2 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Acceptance Criteria
                    <span className="text-[10px] text-muted-foreground/60 ml-1">
                      {isDone ? task.criteria.length : 0}/{task.criteria.length}
                    </span>
                  </h2>
                  <ul className="space-y-2">
                    {task.criteria.map((c, i) => (
                      <li key={i} className="flex items-start gap-2.5">
                        <div
                          className={cn(
                            "mt-0.5 h-4 w-4 shrink-0 rounded border flex items-center justify-center",
                            isDone
                              ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-400"
                              : "border-border/50",
                          )}
                        >
                          {isDone && (
                            <svg
                              viewBox="0 0 16 16"
                              className="h-3 w-3"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.5"
                            >
                              <path d="M3 8l3 3 7-7" />
                            </svg>
                          )}
                        </div>
                        <span
                          className={cn(
                            "text-sm leading-snug",
                            isDone && "text-muted-foreground/70",
                          )}
                        >
                          {c}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Error message */}
              {task.error_message && (
                <section>
                  <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-4">
                    <h3 className="text-xs font-medium text-red-600 dark:text-red-400 mb-1.5 flex items-center gap-1.5">
                      <XCircle className="h-3.5 w-3.5" />
                      Error
                    </h3>
                    <p className="text-sm text-red-600/90 dark:text-red-300/90 whitespace-pre-wrap">
                      {task.error_message}
                    </p>
                  </div>
                </section>
              )}
            </TabsContent>

            {/* Code Tab */}
            <TabsContent value="code" className="space-y-6">
              <section className="flex flex-col items-center justify-center py-16">
                <FileCode2 className="h-10 w-10 text-muted-foreground/30" />
                <p className="mt-3 text-sm text-muted-foreground/60">
                  No code changes yet
                </p>
              </section>
            </TabsContent>

            {/* Versions Tab */}
            <TabsContent value="versions" className="space-y-6">
              {/* Visual Preview */}
              <section>
                <h2 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-1.5">
                  <Eye className="h-3.5 w-3.5" />
                  Visual Preview
                </h2>
                <VisualPreview versions={taskVersions} />
              </section>

              {/* Version Timeline */}
              <section>
                <h2 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-1.5">
                  <GitBranch className="h-3.5 w-3.5" />
                  Version History
                </h2>
                <VersionTimeline versions={taskVersions} />
              </section>
            </TabsContent>

            {/* Agent Tab */}
            <TabsContent value="agent" className="space-y-4">
              {task.threadId ? (
                <section className="h-[500px] rounded-lg border border-border/30 overflow-hidden">
                  <ChatPanel threadId={task.threadId} />
                </section>
              ) : (
                <section className="flex flex-col items-center justify-center h-[500px] rounded-lg border border-border/30">
                  <Bot className="h-10 w-10 text-muted-foreground/30" />
                  <p className="mt-3 text-sm text-muted-foreground/60">
                    No agent session linked to this task
                  </p>
                </section>
              )}
            </TabsContent>
          </Tabs>
        </div>

        {/* Right column - sidebar */}
        <div className="space-y-4">
          {/* Status & Progress */}
          <Card className="border-border/30 bg-card/50">
            <CardContent className="p-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Status & Progress
              </h3>
              <div className="flex items-center gap-2">
                <Badge
                  className={cn(
                    "text-[10px] px-2 py-0.5 rounded-full",
                    STATUS_COLORS[task.status],
                  )}
                  variant="outline"
                >
                  {STATUS_LABELS[task.status]}
                </Badge>
              </div>
              {agentRun && (
                <>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">Progress</span>
                      <span className="font-mono">{agentRun.progress}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${agentRun.progress}%` }}
                      />
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    <span className="text-foreground/80">
                      {agentRun.currentAction}
                    </span>
                  </div>
                </>
              )}
              {!agentRun && isDone && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Progress</span>
                    <span className="font-mono">100%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: "100%" }}
                    />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Details */}
          <Card className="border-border/30 bg-card/50">
            <CardContent className="p-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Details
              </h3>
              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <Calendar className="h-3 w-3" /> Created
                  </span>
                  <span>{formatShortDate(task.created_at)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <Calendar className="h-3 w-3" /> Updated
                  </span>
                  <span>
                    {formatShortDate(task.completed_at ?? task.created_at)}
                  </span>
                </div>
                {sprintName && (
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground flex items-center gap-1.5">
                      <Zap className="h-3 w-3" /> Sprint
                    </span>
                    <span className="text-foreground/80">{sprintName}</span>
                  </div>
                )}
                {projectName && (
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground flex items-center gap-1.5">
                      <GitBranch className="h-3 w-3" /> Project
                    </span>
                    <span className="font-mono text-foreground/80">
                      {projectName}
                    </span>
                  </div>
                )}
                {agentRun && (
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground flex items-center gap-1.5">
                      <Clock className="h-3 w-3" /> Elapsed
                    </span>
                    <span className="font-mono">
                      {formatElapsed(agentRun.elapsedMs)}
                    </span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Dependencies */}
          {(depTasks.length > 0 || blockerTasks.length > 0) && (
            <Card className="border-border/30 bg-card/50">
              <CardContent className="p-4 space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Dependencies
                </h3>
                {depTasks.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground/60">
                      Depends on
                    </p>
                    {depTasks.map((dep) => (
                      <Link
                        key={dep.id}
                        href={`/tasks/${dep.id}`}
                        className="flex items-center gap-2 text-xs hover:bg-muted/30 rounded px-2 py-1.5 -mx-2 transition-colors"
                      >
                        <span
                          className={cn(
                            "h-1.5 w-1.5 rounded-full shrink-0",
                            dep.status === "done"
                              ? "bg-emerald-500"
                              : dep.status === "running"
                                ? "bg-yellow-500"
                                : dep.status === "failed"
                                  ? "bg-red-500"
                                  : "bg-gray-500",
                          )}
                        />
                        <span className="truncate">{dep.title}</span>
                      </Link>
                    ))}
                  </div>
                )}
                {blockerTasks.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground/60">
                      Blocks
                    </p>
                    {blockerTasks.map((bl) => (
                      <Link
                        key={bl.id}
                        href={`/tasks/${bl.id}`}
                        className="flex items-center gap-2 text-xs hover:bg-muted/30 rounded px-2 py-1.5 -mx-2 transition-colors"
                      >
                        <span
                          className={cn(
                            "h-1.5 w-1.5 rounded-full shrink-0",
                            bl.status === "done"
                              ? "bg-emerald-500"
                              : bl.status === "running"
                                ? "bg-yellow-500"
                                : bl.status === "failed"
                                  ? "bg-red-500"
                                  : "bg-gray-500",
                          )}
                        />
                        <span className="truncate">{bl.title}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Actions */}
          <Card className="border-border/30 bg-card/50">
            <CardContent className="p-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Actions
              </h3>
              <div className="flex flex-col gap-2">
                {(task.status === "failed" || task.status === "cancelled") && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5 justify-start"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Retry Task
                  </Button>
                )}
                {(task.status === "running" ||
                  task.status === "pending" ||
                  task.status === "queued") && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5 justify-start text-red-400 hover:text-red-300 hover:bg-red-500/10 border-red-500/20"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Cancel Task
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5 justify-start"
                >
                  <Play className="h-3.5 w-3.5" />
                  Reassign Agent
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Pull to local */}
          <PullCommandCard type="task" id={task.id} />

          {/* Tags */}
          {task.tags.length > 0 && (
            <Card className="border-border/30 bg-card/50">
              <CardContent className="p-4 space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Tags
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {task.tags.map((tag) => (
                    <Badge
                      key={tag}
                      variant="secondary"
                      className="rounded-full text-[10px]"
                    >
                      {tag}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
