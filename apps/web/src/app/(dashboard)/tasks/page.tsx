"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useGetWorkspaces } from "@/api/workspace";
import { useGetTasks, useCreateTask } from "@/api/task";
import { useProject } from "@/contexts/project-context";
import { getProjectsForWorkspace, getAgentRunForTask } from "@/api/mock/data";
import {
  Task,
  TaskStatus,
  TaskPriority,
  KANBAN_STATUSES,
  STATUS_LABELS,
  STATUS_COLORS,
  PRIORITY_COLORS,
} from "@/types/task";
import { TaskColumn } from "@/components/tasks/task-column";
import { TaskDetailSheet } from "@/components/tasks/task-detail-sheet";
import { TaskGraph } from "@/components/tasks/task-graph";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  LayoutGrid,
  List,
  Search,
  Inbox,
  Plus,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Bot,
  DollarSign,
  Eye,
  RotateCcw,
  GitBranch,
  SlidersHorizontal,
} from "lucide-react";
import { ModelSelector, ModelBadge } from "@/components/model-selector";
import { AgentHarnessSelector } from "@/components/agent-harness-selector";
import type { AgentHarness } from "@/types/task";

// ─── Constants ──────────────────────────────────────────────────────────────

/** Map non-kanban statuses into kanban columns. */
function kanbanStatus(s: TaskStatus): TaskStatus {
  if (s === "queued" || s === "blocked") return "pending";
  if (s === "cancelled") return "failed";
  return s;
}

const PRIORITY_OPTIONS: {
  value: TaskPriority;
  label: string;
  color: string;
  ring: string;
}[] = [
  { value: "low", label: "Low", color: "bg-slate-500", ring: "ring-slate-500" },
  {
    value: "medium",
    label: "Medium",
    color: "bg-blue-500",
    ring: "ring-blue-500",
  },
  {
    value: "high",
    label: "High",
    color: "bg-orange-500",
    ring: "ring-orange-500",
  },
  {
    value: "critical",
    label: "Critical",
    color: "bg-red-500",
    ring: "ring-red-500",
  },
];

const PRIORITY_FILTER_OPTIONS: {
  value: TaskPriority | "all";
  label: string;
}[] = [
  { value: "all", label: "All" },
  { value: "critical", label: "Critical" },
  { value: "high", label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" },
];

// Agent name mapping from execution_target
function getAgentLabel(target?: string): string {
  if (!target) return "";
  switch (target) {
    case "claude_code":
      return "Claude Code";
    case "codex":
      return "Codex";
    default:
      return target;
  }
}

// ─── Table sorting ──────────────────────────────────────────────────────────

type SortKey =
  | "title"
  | "status"
  | "priority"
  | "project"
  | "agent"
  | "cost"
  | "created";
type SortDir = "asc" | "desc";

const PRIORITY_ORDER: Record<TaskPriority, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};
const STATUS_ORDER: Record<TaskStatus, number> = {
  running: 0,
  pending: 1,
  queued: 2,
  blocked: 3,
  done: 4,
  failed: 5,
  cancelled: 6,
};

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "--";
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

// ═══════════════════════════════════════════════════════════════════════════
// Component
// ═══════════════════════════════════════════════════════════════════════════

export default function TasksPage() {
  const { workspaces } = useGetWorkspaces();
  const currentWorkspace = workspaces[0] ?? null;
  const { currentProject } = useProject();
  const projectId = currentProject?.id ?? "";
  const workspaceId = currentWorkspace?.id ?? "";
  const {
    tasks,
    tasksLoading: loading,
    tasksRefetch: refetch,
  } = useGetTasks(projectId, workspaceId);
  const createTaskMutation = useCreateTask(projectId, workspaceId);

  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [filterStatus, setFilterStatus] = useState<TaskStatus | "all">("all");
  const [filterPriority, setFilterPriority] = useState<TaskPriority | "all">(
    "all",
  );
  const [mobileColumn, setMobileColumn] = useState<TaskStatus>("pending");

  // View toggle
  const [viewMode, setViewMode] = useState<"kanban" | "list" | "graph">(
    "kanban",
  );

  // Table sorting
  const [sortKey, setSortKey] = useState<SortKey>("created");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  // Search with debounce
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [searchQuery]);

  // Mobile filter sheet
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  // Create task dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newPriority, setNewPriority] = useState<TaskPriority>("medium");
  const [newModel, setNewModel] = useState<string>("claude-sonnet-4-5");
  const [newHarness, setNewHarness] = useState<AgentHarness>("claude_code");

  // Project lookup
  const projectMap = useMemo(() => {
    if (!workspaceId) return new Map<string, string>();
    const projects = getProjectsForWorkspace(workspaceId);
    return new Map(projects.map((p) => [p.id, p.name]));
  }, [workspaceId]);

  // Agent run lookup for progress
  const agentRunMap = useMemo(() => {
    const map = new Map<string, { progress: number }>();
    for (const task of tasks) {
      const run = getAgentRunForTask(task.id);
      if (run) map.set(task.id, { progress: run.progress });
    }
    return map;
  }, [tasks]);

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    createTaskMutation.mutate(
      {
        title: newTitle.trim(),
        description: newDescription,
        priority: newPriority,
        model: newModel,
        agentHarness: newHarness,
      },
      {
        onSuccess: () => {
          setCreateOpen(false);
          setNewTitle("");
          setNewDescription("");
          setNewPriority("medium");
          setNewModel("claude-sonnet-4-5");
          setNewHarness("claude_code");
        },
      },
    );
  };

  const filteredTasks = useMemo(() => {
    let result = tasks as Task[];
    if (filterStatus !== "all") {
      result = result.filter((t) => t.status === filterStatus);
    }
    if (filterPriority !== "all") {
      result = result.filter((t) => t.priority === filterPriority);
    }
    if (debouncedSearch.trim()) {
      const q = debouncedSearch.trim().toLowerCase();
      result = result.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          (t.description ?? "").toLowerCase().includes(q) ||
          (t.tags ?? []).some((tag) => tag.toLowerCase().includes(q)),
      );
    }
    return result;
  }, [tasks, filterStatus, filterPriority, debouncedSearch]);

  // Sorted tasks for table view
  const sortedTasks = useMemo(() => {
    const sorted = [...filteredTasks];
    sorted.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case "title":
          cmp = a.title.localeCompare(b.title);
          break;
        case "status":
          cmp = (STATUS_ORDER[a.status] ?? 99) - (STATUS_ORDER[b.status] ?? 99);
          break;
        case "priority":
          cmp =
            (PRIORITY_ORDER[a.priority] ?? 99) -
            (PRIORITY_ORDER[b.priority] ?? 99);
          break;
        case "project":
          cmp = (projectMap.get(a.project_id) ?? "").localeCompare(
            projectMap.get(b.project_id) ?? "",
          );
          break;
        case "agent":
          cmp = getAgentLabel(a.execution_target).localeCompare(
            getAgentLabel(b.execution_target),
          );
          break;
        case "cost":
          cmp = (a.cost_usd ?? 0) - (b.cost_usd ?? 0);
          break;
        case "created":
          cmp =
            new Date(a.created_at ?? 0).getTime() -
            new Date(b.created_at ?? 0).getTime();
          break;
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return sorted;
  }, [filteredTasks, sortKey, sortDir, projectMap]);

  const grouped = useMemo(() => {
    const map: Record<string, Task[]> = {};
    for (const s of KANBAN_STATUSES) map[s] = [];
    for (const task of filteredTasks) {
      const col = kanbanStatus(task.status);
      if (map[col]) map[col].push(task);
    }
    return map as Record<TaskStatus, Task[]>;
  }, [filteredTasks]);

  // Active filter count for mobile badge
  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filterStatus !== "all") count++;
    if (filterPriority !== "all") count++;
    if (debouncedSearch.trim()) count++;
    return count;
  }, [filterStatus, filterPriority, debouncedSearch]);

  // Summary stats
  const stats = useMemo(() => {
    const total = tasks.length;
    const running = tasks.filter((t) => t.status === "running").length;
    const done = tasks.filter((t) => t.status === "done").length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total, running, done, pct };
  }, [tasks]);

  const router = useRouter();

  const handleTaskClick = useCallback(
    (task: Task) => {
      router.push(`/tasks/${task.id}`);
    },
    [router],
  );

  const handleStatusChange = useCallback(
    async (taskId: string, newStatus: TaskStatus) => {
      // Mock: just update local state (no real API)
      setSelectedTask((prev) =>
        prev?.id === taskId ? { ...prev, status: newStatus } : prev,
      );
    },
    [],
  );

  const handleSort = useCallback((key: SortKey) => {
    setSortKey((prev) => {
      if (prev === key) {
        setSortDir((d) => (d === "asc" ? "desc" : "asc"));
        return prev;
      }
      setSortDir("asc");
      return key;
    });
  }, []);

  if (!currentWorkspace) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3 animate-fade-in">
        <LayoutGrid className="w-8 h-8 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">
          Select a workspace to view tasks
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="border-b border-border/50 px-4 py-2 space-y-2 md:px-6 md:py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h1 className="text-lg md:text-xl font-semibold text-foreground">
              Tasks
            </h1>
            {tasks.length > 0 && (
              <span className="text-xs text-muted-foreground">
                {stats.total} task{stats.total !== 1 ? "s" : ""}
                {stats.running > 0 && (
                  <>
                    {" "}
                    &middot;{" "}
                    <span className="text-yellow-500">
                      {stats.running} running
                    </span>
                  </>
                )}{" "}
                &middot; <span className="text-green-500">{stats.pct}%</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* View toggle */}
            <div className="flex items-center rounded-lg border border-border overflow-hidden">
              <button
                type="button"
                onClick={() => setViewMode("kanban")}
                className={cn(
                  "p-1.5 transition-colors",
                  viewMode === "kanban"
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={cn(
                  "p-1.5 transition-colors",
                  viewMode === "list"
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <List className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("graph")}
                className={cn(
                  "p-1.5 transition-colors",
                  viewMode === "graph"
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <GitBranch className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Mobile filter button */}
            <button
              type="button"
              onClick={() => setMobileFilterOpen(true)}
              className="md:hidden relative p-1.5 rounded-lg border border-border text-muted-foreground hover:text-foreground transition-colors"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              {activeFilterCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 flex items-center justify-center h-4 w-4 rounded-full bg-primary text-[9px] font-bold text-primary-foreground">
                  {activeFilterCount}
                </span>
              )}
            </button>

            <Button
              size="sm"
              onClick={() => setCreateOpen(true)}
              className="gap-1.5"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Create Task</span>
            </Button>
          </div>
        </div>

        {/* Filter bar - desktop only */}
        <div className="hidden md:flex items-center gap-3 flex-wrap">
          {/* Status filter */}
          <div className="flex items-center gap-1">
            {(["all", ...KANBAN_STATUSES] as const).map((s) => (
              <button
                key={s}
                onClick={() => setFilterStatus(s)}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                  filterStatus === s
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted",
                )}
              >
                {s === "all" ? "All" : STATUS_LABELS[s]}
              </button>
            ))}
          </div>

          {/* Priority filter */}
          <div className="flex items-center gap-1 border-l border-border/50 pl-3">
            {PRIORITY_FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => setFilterPriority(opt.value)}
                className={cn(
                  "rounded-full px-2.5 py-1 text-xs font-medium transition-colors",
                  filterPriority === opt.value
                    ? opt.value === "critical"
                      ? "bg-red-500/20 text-red-300"
                      : opt.value === "high"
                        ? "bg-orange-500/20 text-orange-300"
                        : opt.value === "medium"
                          ? "bg-blue-500/20 text-blue-300"
                          : opt.value === "low"
                            ? "bg-slate-500/20 text-slate-300"
                            : "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted",
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Search input */}
          <div className="relative ml-auto">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground" />
            <Input
              placeholder="Search tasks..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-48 h-7 text-xs pl-7 rounded-full"
            />
          </div>
        </div>
      </div>

      {/* Mobile column tabs - scrollable pill bar (kanban only) */}
      {viewMode === "kanban" && (
        <div className="flex gap-2 px-4 py-2.5 border-b border-border/50 overflow-x-auto no-scrollbar md:hidden">
          {KANBAN_STATUSES.map((s) => (
            <button
              key={s}
              onClick={() => setMobileColumn(s)}
              className={cn(
                "flex items-center gap-1.5 shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all",
                mobileColumn === s
                  ? "bg-foreground text-background"
                  : "bg-muted/50 text-muted-foreground",
              )}
            >
              {STATUS_LABELS[s]}
              <span
                className={cn(
                  "inline-flex items-center justify-center min-w-[18px] h-[18px] rounded-full px-1 text-[10px] font-semibold",
                  mobileColumn === s
                    ? "bg-background/20 text-background"
                    : "bg-muted text-muted-foreground",
                )}
              >
                {grouped[s]?.length ?? 0}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Board / Table / Graph */}
      <div
        className={cn(
          "flex-1 overflow-x-auto overflow-y-hidden",
          viewMode === "kanban"
            ? "p-2 md:p-6"
            : viewMode === "graph"
              ? "p-0"
              : "p-0",
        )}
      >
        {loading ? (
          <>
            <div className="hidden md:flex gap-4 h-full p-3 md:p-6">
              {KANBAN_STATUSES.map((s, idx) => (
                <div
                  key={s}
                  className="flex flex-col min-w-[280px] max-w-[320px] flex-1 gap-2"
                >
                  <div
                    className="h-6 w-24 rounded bg-muted animate-pulse"
                    style={{ animationDelay: `${idx * 100}ms` }}
                  />
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-24 rounded-xl bg-muted animate-pulse"
                      style={{ animationDelay: `${idx * 100 + i * 120}ms` }}
                    />
                  ))}
                </div>
              ))}
            </div>
            <div className="md:hidden flex flex-col gap-2 p-3">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-20 rounded-xl bg-muted animate-pulse"
                  style={{ animationDelay: `${i * 120}ms` }}
                />
              ))}
            </div>
          </>
        ) : filteredTasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-3 animate-fade-in p-4 md:p-6">
            <Inbox className="w-8 h-8 text-muted-foreground" />
            <div className="text-center space-y-1">
              <p className="text-sm font-medium">No tasks found</p>
              <p className="text-xs text-muted-foreground">
                {filterStatus !== "all" ||
                filterPriority !== "all" ||
                debouncedSearch
                  ? "Try adjusting your filters"
                  : "Create a task to get started"}
              </p>
            </div>
          </div>
        ) : viewMode === "kanban" ? (
          <>
            <div className="hidden gap-4 h-full md:flex">
              {KANBAN_STATUSES.map((status) => (
                <TaskColumn
                  key={status}
                  status={status}
                  tasks={grouped[status]}
                  onTaskClick={handleTaskClick}
                  onAddClick={() => setCreateOpen(true)}
                />
              ))}
            </div>
            <div className="flex h-full md:hidden">
              <TaskColumn
                key={mobileColumn}
                status={mobileColumn}
                tasks={grouped[mobileColumn]}
                onTaskClick={handleTaskClick}
                onAddClick={() => setCreateOpen(true)}
              />
            </div>
          </>
        ) : viewMode === "graph" ? (
          /* ─── Graph View ──────────────────────────────────────────── */
          <TaskGraph tasks={filteredTasks} onTaskClick={handleTaskClick} />
        ) : (
          /* ─── List View ──────────────────────────────────────────── */
          <div className="overflow-y-auto h-full">
            {/* Desktop table */}
            <table className="hidden md:table w-full text-sm">
              <thead className="sticky top-0 bg-background border-b border-border z-10">
                <tr>
                  <SortableHeader
                    label="Title"
                    sortKey="title"
                    currentKey={sortKey}
                    dir={sortDir}
                    onClick={handleSort}
                    className="pl-4"
                  />
                  <SortableHeader
                    label="Status"
                    sortKey="status"
                    currentKey={sortKey}
                    dir={sortDir}
                    onClick={handleSort}
                  />
                  <SortableHeader
                    label="Priority"
                    sortKey="priority"
                    currentKey={sortKey}
                    dir={sortDir}
                    onClick={handleSort}
                  />
                  <SortableHeader
                    label="Project"
                    sortKey="project"
                    currentKey={sortKey}
                    dir={sortDir}
                    onClick={handleSort}
                  />
                  <SortableHeader
                    label="Agent"
                    sortKey="agent"
                    currentKey={sortKey}
                    dir={sortDir}
                    onClick={handleSort}
                  />
                  <SortableHeader
                    label="Cost"
                    sortKey="cost"
                    currentKey={sortKey}
                    dir={sortDir}
                    onClick={handleSort}
                  />
                  <SortableHeader
                    label="Created"
                    sortKey="created"
                    currentKey={sortKey}
                    dir={sortDir}
                    onClick={handleSort}
                    className="pr-4"
                  />
                  <th className="w-16 pr-4" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border/30">
                {sortedTasks.map((task) => {
                  const project = projectMap.get(task.project_id);
                  const agent = getAgentLabel(task.execution_target);
                  const run = agentRunMap.get(task.id);

                  return (
                    <tr
                      key={task.id}
                      onClick={() => handleTaskClick(task)}
                      className="cursor-pointer hover:bg-muted/30 transition-colors group/row"
                    >
                      {/* Title */}
                      <td className="py-2 pl-4 pr-3 max-w-[300px]">
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              "h-2 w-2 rounded-full shrink-0",
                              task.priority === "critical"
                                ? "bg-red-500"
                                : task.priority === "high"
                                  ? "bg-orange-500"
                                  : task.priority === "medium"
                                    ? "bg-blue-500"
                                    : "bg-slate-500",
                            )}
                          />
                          <span className="text-xs font-medium truncate">
                            {task.title}
                          </span>
                          <ModelBadge modelId={task.model} />
                        </div>
                        {run && (
                          <div className="ml-4 mt-1 flex items-center gap-2">
                            <div className="h-1 w-16 rounded-full bg-muted overflow-hidden">
                              <div
                                className="h-full rounded-full bg-primary transition-all"
                                style={{ width: `${run.progress}%` }}
                              />
                            </div>
                            <span className="text-[10px] text-muted-foreground">
                              {run.progress}%
                            </span>
                          </div>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-2 px-3">
                        <Badge
                          className={cn(
                            "text-[10px] px-1.5 py-0 rounded-full",
                            STATUS_COLORS[task.status],
                          )}
                          variant="outline"
                        >
                          {STATUS_LABELS[task.status]}
                        </Badge>
                      </td>

                      {/* Priority */}
                      <td className="py-2 px-3">
                        <Badge
                          className={cn(
                            "text-[10px] px-1.5 py-0 rounded-full",
                            PRIORITY_COLORS[task.priority],
                          )}
                          variant="outline"
                        >
                          {task.priority}
                        </Badge>
                      </td>

                      {/* Project */}
                      <td className="py-2 px-3">
                        <span className="text-[11px] text-muted-foreground font-mono truncate">
                          {project ?? "--"}
                        </span>
                      </td>

                      {/* Agent */}
                      <td className="py-2 px-3">
                        {agent ? (
                          <Badge
                            variant="outline"
                            className="text-[9px] px-1.5 py-0 rounded-full border-violet-500/30 bg-violet-500/10 text-violet-300"
                          >
                            <Bot className="h-2.5 w-2.5 mr-0.5" />
                            {agent}
                          </Badge>
                        ) : (
                          <span className="text-[11px] text-muted-foreground/50">
                            --
                          </span>
                        )}
                      </td>

                      {/* Cost */}
                      <td className="py-2 px-3">
                        {task.cost_usd != null && task.cost_usd > 0 ? (
                          <span className="flex items-center gap-0.5 text-[11px] text-emerald-400 font-mono">
                            <DollarSign className="h-2.5 w-2.5" />
                            {task.cost_usd.toFixed(2)}
                          </span>
                        ) : (
                          <span className="text-[11px] text-muted-foreground/50">
                            --
                          </span>
                        )}
                      </td>

                      {/* Created */}
                      <td className="py-2 px-3 pr-4">
                        <span className="text-[11px] text-muted-foreground">
                          {formatDate(task.created_at)}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-2 pr-4">
                        <div className="flex items-center gap-0.5 opacity-0 group-hover/row:opacity-100 transition-opacity">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleTaskClick(task);
                            }}
                            className="rounded p-1 text-muted-foreground/50 hover:text-foreground hover:bg-muted transition-colors"
                            title="View details"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          {task.status === "failed" && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleTaskClick(task);
                              }}
                              className="rounded p-1 text-muted-foreground/50 hover:text-orange-400 hover:bg-orange-500/10 transition-colors"
                              title="Retry task"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Mobile stacked cards for list view */}
            <div className="md:hidden flex flex-col gap-2 p-3">
              {sortedTasks.map((task) => {
                const agent = getAgentLabel(task.execution_target);
                return (
                  <div
                    key={task.id}
                    onClick={() => handleTaskClick(task)}
                    className={cn(
                      "rounded-lg border border-border bg-card p-3 space-y-2 cursor-pointer",
                      "active:scale-[0.98] transition-all",
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span
                          className={cn(
                            "h-2 w-2 rounded-full shrink-0",
                            task.priority === "critical"
                              ? "bg-red-500"
                              : task.priority === "high"
                                ? "bg-orange-500"
                                : task.priority === "medium"
                                  ? "bg-blue-500"
                                  : "bg-slate-500",
                          )}
                        />
                        <span className="text-xs font-medium truncate">
                          {task.title}
                        </span>
                      </div>
                      <Badge
                        className={cn(
                          "shrink-0 text-[10px] px-1.5 py-0 rounded-full",
                          STATUS_COLORS[task.status],
                        )}
                        variant="outline"
                      >
                        {STATUS_LABELS[task.status]}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge
                        className={cn(
                          "text-[10px] px-1.5 py-0 rounded-full",
                          PRIORITY_COLORS[task.priority],
                        )}
                        variant="outline"
                      >
                        {task.priority}
                      </Badge>
                      {agent && (
                        <Badge
                          variant="outline"
                          className="text-[9px] px-1.5 py-0 rounded-full border-violet-500/30 bg-violet-500/10 text-violet-300"
                        >
                          <Bot className="h-2.5 w-2.5 mr-0.5" />
                          {agent}
                        </Badge>
                      )}
                      {task.cost_usd != null && task.cost_usd > 0 && (
                        <span className="flex items-center gap-0.5 text-[10px] text-emerald-400 font-mono ml-auto">
                          <DollarSign className="h-2.5 w-2.5" />
                          {task.cost_usd.toFixed(2)}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <TaskDetailSheet
        task={selectedTask}
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        onStatusChange={handleStatusChange}
      />

      {/* Mobile Filter Sheet */}
      <Sheet open={mobileFilterOpen} onOpenChange={setMobileFilterOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl max-h-[70vh]">
          <SheetHeader className="pb-4">
            <SheetTitle className="text-base">Filters</SheetTitle>
            <SheetDescription className="text-xs">
              Narrow down your task list
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-5 overflow-y-auto">
            {/* Search */}
            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Search
              </label>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <Input
                  placeholder="Search tasks..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-9 text-sm pl-8 rounded-lg"
                />
              </div>
            </div>

            {/* Status */}
            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Status
              </label>
              <div className="flex flex-wrap gap-2">
                {(["all", ...KANBAN_STATUSES] as const).map((s) => (
                  <button
                    key={s}
                    onClick={() => setFilterStatus(s)}
                    className={cn(
                      "rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                      filterStatus === s
                        ? "bg-foreground text-background"
                        : "bg-muted/50 text-muted-foreground",
                    )}
                  >
                    {s === "all" ? "All" : STATUS_LABELS[s]}
                  </button>
                ))}
              </div>
            </div>

            {/* Priority */}
            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Priority
              </label>
              <div className="flex flex-wrap gap-2">
                {PRIORITY_FILTER_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setFilterPriority(opt.value)}
                    className={cn(
                      "rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                      filterPriority === opt.value
                        ? opt.value === "critical"
                          ? "bg-red-500/20 text-red-300"
                          : opt.value === "high"
                            ? "bg-orange-500/20 text-orange-300"
                            : opt.value === "medium"
                              ? "bg-blue-500/20 text-blue-300"
                              : opt.value === "low"
                                ? "bg-slate-500/20 text-slate-300"
                                : "bg-foreground text-background"
                        : "bg-muted/50 text-muted-foreground",
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Clear + Apply */}
            <div className="flex gap-2 pt-2 pb-4">
              <Button
                variant="outline"
                size="sm"
                className="flex-1"
                onClick={() => {
                  setFilterStatus("all");
                  setFilterPriority("all");
                  setSearchQuery("");
                }}
              >
                Clear All
              </Button>
              <Button
                size="sm"
                className="flex-1"
                onClick={() => setMobileFilterOpen(false)}
              >
                Apply ({filteredTasks.length} result
                {filteredTasks.length !== 1 ? "s" : ""})
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Create Task Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Task</DialogTitle>
            <DialogDescription>
              Add a new task to this workspace.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateTask} className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Title *</label>
              <Input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Task title"
                required
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Description</label>
              <textarea
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="Describe the task..."
                className="flex min-h-[80px] w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-none"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Priority</label>
              <div className="flex items-center gap-2">
                {PRIORITY_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setNewPriority(opt.value)}
                    className={cn(
                      "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium border transition-all",
                      newPriority === opt.value
                        ? `${opt.ring} ring-2 ring-offset-1 ring-offset-background border-transparent`
                        : "border-border text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <span className={cn("h-2 w-2 rounded-full", opt.color)} />
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Model</label>
              <ModelSelector value={newModel} onChange={setNewModel} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Agent Harness</label>
              <AgentHarnessSelector
                value={newHarness}
                onChange={setNewHarness}
                variant="compact"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!newTitle.trim() || createTaskMutation.isPending}
              >
                {createTaskMutation.isPending ? "Creating..." : "Create Task"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Sortable Table Header ──────────────────────────────────────────────────

function SortableHeader({
  label,
  sortKey,
  currentKey,
  dir,
  onClick,
  className,
}: {
  label: string;
  sortKey: SortKey;
  currentKey: SortKey;
  dir: SortDir;
  onClick: (key: SortKey) => void;
  className?: string;
}) {
  const active = currentKey === sortKey;
  return (
    <th className={cn("py-2 px-3 text-left", className)}>
      <button
        type="button"
        onClick={() => onClick(sortKey)}
        className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors"
      >
        {label}
        {active ? (
          dir === "asc" ? (
            <ArrowUp className="h-3 w-3" />
          ) : (
            <ArrowDown className="h-3 w-3" />
          )
        ) : (
          <ArrowUpDown className="h-3 w-3 opacity-30" />
        )}
      </button>
    </th>
  );
}
