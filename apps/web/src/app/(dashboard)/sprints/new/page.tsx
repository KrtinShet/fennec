"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  Check,
  ChevronRight,
  Clock,
  DollarSign,
  Search,
  Sparkles,
  Target,
} from "lucide-react";
import { useGetTasks } from "@/api/task";
import { useCreateSprint } from "@/api/sprint";
import { useGetWorkspaces } from "@/api/workspace";
import { useProject } from "@/contexts/project-context";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { ModelSelector } from "@/components/model-selector";

// ─── Constants ──────────────────────────────────────────────────────────────

type DurationPreset = "4h" | "1d" | "1w" | "custom";

const DURATION_OPTIONS: { key: DurationPreset; label: string }[] = [
  { key: "4h", label: "4 hours" },
  { key: "1d", label: "1 day" },
  { key: "1w", label: "1 week" },
  { key: "custom", label: "Custom" },
];

const PRIORITY_BADGE: Record<string, string> = {
  critical: "bg-red-500/15 text-red-300 border-red-500/30",
  high: "bg-orange-500/15 text-orange-300 border-orange-500/30",
  medium: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  low: "bg-zinc-500/15 text-zinc-400 border-zinc-500/30",
};

// ─── Helpers ────────────────────────────────────────────────────────────────

function toDateInputValue(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getEndDateForPreset(start: string, preset: DurationPreset): string {
  const d = new Date(start + "T00:00:00");
  switch (preset) {
    case "4h":
      return start; // same day
    case "1d":
      d.setDate(d.getDate() + 1);
      return toDateInputValue(d);
    case "1w":
      d.setDate(d.getDate() + 7);
      return toDateInputValue(d);
    default:
      return start;
  }
}

// ─── AI Suggestion IDs (first 4 pending/blocked tasks sorted by priority) ──

function getAiSuggestedIds(
  tasks: { id: string; status: string; priority_raw: number }[],
): string[] {
  return tasks
    .filter((t) => t.status === "pending" || t.status === "blocked")
    .sort((a, b) => a.priority_raw - b.priority_raw)
    .slice(0, 4)
    .map((t) => t.id);
}

// ─── Page ───────────────────────────────────────────────────────────────────

export default function NewSprintPage() {
  const router = useRouter();
  const { workspaces, workspacesLoading: wsLoading } = useGetWorkspaces();
  const currentWorkspace = workspaces[0] ?? null;
  const { currentProject } = useProject();
  const projectId = currentProject?.id ?? "";
  const workspaceId = currentWorkspace?.id ?? "";
  const { tasks, tasksLoading } = useGetTasks(projectId, workspaceId);
  const createSprint = useCreateSprint(workspaceId, projectId);

  // Form state
  const [name, setName] = useState("");
  const [goal, setGoal] = useState("");
  const [duration, setDuration] = useState<DurationPreset>("1w");
  const today = toDateInputValue(new Date());
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(getEndDateForPreset(today, "1w"));
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(
    new Set(),
  );
  const [taskSearch, setTaskSearch] = useState("");
  const [defaultModel, setDefaultModel] = useState<string>("claude-sonnet-4-5");

  const loading = wsLoading || tasksLoading;

  // Available tasks = not "done", not "running" (unassigned to any sprint in a real app)
  const availableTasks = useMemo(
    () =>
      tasks.filter(
        (t) =>
          t.status === "pending" ||
          t.status === "blocked" ||
          t.status === "queued",
      ),
    [tasks],
  );

  // AI suggested task IDs
  const aiSuggestedIds = useMemo(() => getAiSuggestedIds(tasks), [tasks]);

  // Filtered by search
  const filteredTasks = useMemo(() => {
    if (!taskSearch.trim()) return availableTasks;
    const q = taskSearch.toLowerCase();
    return availableTasks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.priority.toLowerCase().includes(q) ||
        t.tags.some((tag) => tag.toLowerCase().includes(q)),
    );
  }, [availableTasks, taskSearch]);

  // Selected task summary
  const selectedSummary = useMemo(() => {
    const selected = tasks.filter((t) => selectedTaskIds.has(t.id));
    const totalCost = selected.reduce(
      (sum, t) => sum + (t.cost_usd ?? 0.13),
      0,
    );
    return {
      count: selected.length,
      cost: totalCost,
    };
  }, [tasks, selectedTaskIds]);

  // Duration preset handler
  function handleDurationChange(preset: DurationPreset) {
    setDuration(preset);
    if (preset !== "custom") {
      setEndDate(getEndDateForPreset(startDate, preset));
    }
  }

  // Toggle task selection
  function toggleTask(taskId: string) {
    setSelectedTaskIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) {
        next.delete(taskId);
      } else {
        next.add(taskId);
      }
      return next;
    });
  }

  // Add all AI-suggested tasks
  function addAllSuggested() {
    setSelectedTaskIds((prev) => {
      const next = new Set(prev);
      for (const id of aiSuggestedIds) {
        next.add(id);
      }
      return next;
    });
  }

  async function handleCreate() {
    const result = await createSprint.mutateAsync({
      name,
      goal,
      taskIds: Array.from(selectedTaskIds),
      startDate,
      endDate,
    });
    router.push(`/sprints/${result.id}`);
  }

  const canCreate = name.trim().length > 0 && selectedTaskIds.size > 0;

  return (
    <div className="flex flex-col h-full animate-fade-in">
      {/* Header */}
      <div className="border-b border-border/50 px-6 py-4 space-y-1">
        {/* Breadcrumb */}
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Link
            href="/sprints"
            className="hover:text-foreground transition-colors"
          >
            Sprints
          </Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-foreground">New Sprint</span>
        </div>
        {/* Title */}
        <div className="flex items-center gap-3">
          <Link
            href="/sprints"
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-xl font-semibold text-foreground">
              Create a Sprint
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Organize work into a focused execution cycle
            </p>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-6xl mx-auto p-6">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_0.82fr] gap-6">
            {/* ── Left Column: Form ─────────────────────────────────── */}
            <div className="space-y-5">
              {/* Sprint Name */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Sprint Name
                </label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Auth System v1"
                  className="bg-muted/20 border-border/40 h-10"
                />
              </div>

              {/* Sprint Goal */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Sprint Goal
                </label>
                <Textarea
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  placeholder="What should be accomplished by the end of this sprint?"
                  rows={3}
                  className="bg-muted/20 border-border/40 resize-none"
                />
              </div>

              {/* Duration */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Duration
                </label>
                <div className="flex items-center gap-2">
                  {DURATION_OPTIONS.map((opt) => (
                    <button
                      key={opt.key}
                      onClick={() => handleDurationChange(opt.key)}
                      className={cn(
                        "inline-flex items-center rounded-md px-3 py-1.5 text-xs font-medium transition-all duration-150 border",
                        duration === opt.key
                          ? "bg-primary text-primary-foreground border-primary shadow-sm"
                          : "text-muted-foreground border-border/40 hover:text-foreground hover:bg-muted/30",
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Date Inputs */}
              <div
                className={cn(
                  "grid grid-cols-2 gap-4 transition-all duration-200",
                  duration !== "custom" && "opacity-60",
                )}
              >
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <Calendar className="h-3 w-3" />
                    Start Date
                  </label>
                  <Input
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      if (duration !== "custom") {
                        setEndDate(
                          getEndDateForPreset(e.target.value, duration),
                        );
                      }
                    }}
                    disabled={duration !== "custom"}
                    className="bg-muted/20 border-border/40"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <Calendar className="h-3 w-3" />
                    End Date
                  </label>
                  <Input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    disabled={duration !== "custom"}
                    className="bg-muted/20 border-border/40"
                  />
                </div>
              </div>

              {/* Default Model */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Default Model
                </label>
                <p className="text-[11px] text-muted-foreground mb-1">
                  Model used for all tasks in this sprint
                </p>
                <ModelSelector
                  value={defaultModel}
                  onChange={setDefaultModel}
                />
              </div>

              {/* Sprint Summary Preview */}
              {canCreate && (
                <Card className="border-border/30 bg-muted/10">
                  <CardContent className="px-4 py-3">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Target className="h-3.5 w-3.5 text-emerald-400" />
                      <span>
                        <span className="text-foreground font-medium">
                          {name}
                        </span>{" "}
                        &middot; {selectedSummary.count} tasks &middot;{" "}
                        {startDate} to {endDate}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* ── Right Column: Task Selection ──────────────────────── */}
            <div className="space-y-3">
              {/* Header + Search */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold">Select Tasks</h2>
                  {selectedTaskIds.size > 0 && (
                    <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                      <span className="text-foreground font-medium">
                        {selectedSummary.count} tasks
                      </span>
                      <Separator orientation="vertical" className="h-3" />
                      <span className="flex items-center gap-0.5">
                        <DollarSign className="h-3 w-3" />
                        Est. ${selectedSummary.cost.toFixed(2)}
                      </span>
                    </div>
                  )}
                </div>
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    value={taskSearch}
                    onChange={(e) => setTaskSearch(e.target.value)}
                    placeholder="Search tasks..."
                    className="pl-8 bg-muted/20 border-border/40 h-8 text-xs"
                  />
                </div>
              </div>

              {/* AI Suggestion Banner */}
              {!loading && aiSuggestedIds.length > 0 && (
                <div className="rounded-lg border border-blue-500/20 bg-blue-500/5 px-3.5 py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <Sparkles className="h-3.5 w-3.5 text-blue-400 shrink-0" />
                    <span className="text-xs text-blue-300/90 truncate">
                      AI suggests {aiSuggestedIds.length} tasks based on
                      priority and dependencies
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={addAllSuggested}
                    className="shrink-0 text-blue-400 hover:text-blue-300 hover:bg-blue-500/10 h-6 px-2 text-[11px]"
                  >
                    Add All
                  </Button>
                </div>
              )}

              {/* Task List */}
              <Card className="border-border/30 overflow-hidden">
                <ScrollArea className="h-[380px]">
                  {loading ? (
                    <div className="p-6 text-center">
                      <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                        <Clock className="h-3.5 w-3.5 animate-pulse" />
                        Loading tasks...
                      </div>
                    </div>
                  ) : filteredTasks.length === 0 ? (
                    <div className="p-6 text-center">
                      <p className="text-xs text-muted-foreground">
                        {taskSearch
                          ? "No tasks match your search"
                          : "No available tasks"}
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-border/20">
                      {filteredTasks.map((task) => {
                        const isSelected = selectedTaskIds.has(task.id);
                        const isSuggested = aiSuggestedIds.includes(task.id);
                        return (
                          <button
                            key={task.id}
                            onClick={() => toggleTask(task.id)}
                            className={cn(
                              "w-full text-left px-3.5 py-2.5 flex items-center gap-3 transition-all duration-150 group",
                              isSelected
                                ? "bg-primary/5 border-l-2 border-l-primary"
                                : "hover:bg-muted/20 border-l-2 border-l-transparent",
                            )}
                          >
                            {/* Checkbox */}
                            <div
                              className={cn(
                                "h-4 w-4 rounded border flex items-center justify-center shrink-0 transition-all duration-150",
                                isSelected
                                  ? "bg-primary border-primary"
                                  : "border-border/60 group-hover:border-border",
                              )}
                            >
                              {isSelected && (
                                <Check className="h-2.5 w-2.5 text-primary-foreground" />
                              )}
                            </div>

                            {/* Task info */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-xs text-foreground/90 truncate">
                                  {task.title}
                                </span>
                                {isSuggested && !isSelected && (
                                  <Sparkles className="h-2.5 w-2.5 text-blue-400 shrink-0" />
                                )}
                              </div>
                              {task.cost_usd !== undefined && (
                                <span className="text-[10px] text-muted-foreground">
                                  ~${task.cost_usd.toFixed(2)}
                                </span>
                              )}
                            </div>

                            {/* Priority badge */}
                            <Badge
                              variant="outline"
                              className={cn(
                                "text-[9px] px-1.5 py-0 shrink-0",
                                PRIORITY_BADGE[task.priority] ??
                                  PRIORITY_BADGE.low,
                              )}
                            >
                              {task.priority}
                            </Badge>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </ScrollArea>
              </Card>
            </div>
          </div>
        </div>
      </div>

      {/* Action Bar */}
      <div className="border-t border-border/50 px-6 py-3.5 flex items-center justify-between">
        <Link
          href="/sprints"
          className="text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          Cancel
        </Link>
        <Button
          size="lg"
          disabled={!canCreate || createSprint.isPending}
          onClick={handleCreate}
          className="min-w-[160px]"
        >
          {createSprint.isPending ? "Creating..." : "Create Sprint"}
        </Button>
      </div>
    </div>
  );
}
