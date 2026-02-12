"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Command } from "cmdk";
import {
  Search,
  LayoutGrid,
  FolderKanban,
  CalendarRange,
  CalendarDays,
  DollarSign,
  Zap,
  Settings,
  MessageSquare,
  Plus,
  Sun,
  ArrowRightLeft,
  FileText,
  CircleDot,
  AlertTriangle,
  CheckCircle2,
  Clock,
  XCircle,
  Ban,
  Loader2,
  Home,
  Workflow,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  useMockThreads,
  useMockTasks,
  useMockSprints,
  useMockWorkspaces,
} from "@/hooks/use-mock-api";
import { useProject } from "@/contexts/project-context";
import type { ThreadType } from "@/lib/mock-data";
import type { TaskStatus, TaskPriority } from "@/types/task";
import type { SprintStatus } from "@/types/sprint";

// ─── Shared styles ──────────────────────────────────────────────────────────

const GROUP_HEADING_CLS =
  "[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:select-none";

const ITEM_CLS = cn(
  "flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm text-muted-foreground cursor-pointer select-none",
  "aria-selected:bg-accent aria-selected:text-accent-foreground",
  "hover:bg-accent/50",
  "transition-colors duration-75"
);

const KBD_CLS =
  "ml-auto inline-flex h-5 items-center gap-0.5 rounded border border-border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground";

const SEPARATOR_CLS = "mx-2 my-1.5 h-px bg-border";

const PREVIEW_CLS = "text-[11px] text-muted-foreground/60 truncate max-w-[200px]";

// ─── Thread type badge colors ───────────────────────────────────────────────

const THREAD_TYPE_STYLES: Record<ThreadType, string> = {
  meeting_notes: "bg-blue-500/20 text-blue-300",
  brainstorm: "bg-purple-500/20 text-purple-300",
  planning: "bg-green-500/20 text-green-300",
  debug: "bg-red-500/20 text-red-300",
  freeform: "bg-zinc-500/20 text-zinc-400",
};

const THREAD_TYPE_LABELS: Record<ThreadType, string> = {
  meeting_notes: "Meeting",
  brainstorm: "Brainstorm",
  planning: "Planning",
  debug: "Debug",
  freeform: "Freeform",
};

// ─── Task status config ─────────────────────────────────────────────────────

const TASK_STATUS_STYLES: Record<
  TaskStatus,
  { color: string; icon: typeof CircleDot }
> = {
  pending: { color: "text-yellow-400", icon: Clock },
  queued: { color: "text-zinc-400", icon: Clock },
  running: { color: "text-blue-400", icon: Loader2 },
  done: { color: "text-green-400", icon: CheckCircle2 },
  failed: { color: "text-red-400", icon: XCircle },
  blocked: { color: "text-orange-400", icon: AlertTriangle },
  cancelled: { color: "text-zinc-500", icon: Ban },
};

const PRIORITY_DOTS: Record<TaskPriority, string> = {
  critical: "bg-red-400",
  high: "bg-orange-400",
  medium: "bg-blue-400",
  low: "bg-zinc-500",
};

// ─── Sprint status styles ───────────────────────────────────────────────────

const SPRINT_STATUS_STYLES: Record<SprintStatus, string> = {
  planning: "bg-blue-500/20 text-blue-300",
  active: "bg-green-500/20 text-green-300",
  completed: "bg-zinc-500/20 text-zinc-400",
};

// ─── Navigation items ───────────────────────────────────────────────────────

const NAV_ITEMS = [
  { href: "/", icon: Home, label: "Dashboard", shortcut: "D" },
  { href: "/chat", icon: MessageSquare, label: "Chat", shortcut: "T" },
  { href: "/tasks", icon: LayoutGrid, label: "Tasks", shortcut: "K" },
  { href: "/repos", icon: FolderKanban, label: "Repos", shortcut: "P" },
  {
    href: "/sprints",
    icon: CalendarRange,
    label: "Sprints",
    shortcut: "S",
  },
  { href: "/costs", icon: DollarSign, label: "Costs" },
  { href: "/activity", icon: Zap, label: "Activity" },
  { href: "/flows", icon: Workflow, label: "Flows" },
  { href: "/settings", icon: Settings, label: "Settings", shortcut: "," },
];

// ─── CommandBar Component ───────────────────────────────────────────────────

export function CommandBar() {
  const [open, setOpen] = useState(false);
  const [inputValue, setInputValue] = useState("");
  const router = useRouter();
  const { theme, setTheme } = useTheme();

  // Mock data hooks
  const { currentWorkspace, workspaces, setCurrentWorkspace } =
    useMockWorkspaces();
  const { currentProject } = useProject();
  const wsId = currentWorkspace?.id ?? "";
  const projectId = currentProject?.id ?? "";
  const { threads, loading: threadsLoading } = useMockThreads(projectId, wsId);
  const { tasks, loading: tasksLoading } = useMockTasks(projectId, wsId);
  const { sprints, loading: sprintsLoading } = useMockSprints(projectId, wsId);

  const hasQuery = inputValue.trim().length > 0;
  const isLoading = threadsLoading || tasksLoading || sprintsLoading;

  // ─── Search results ─────────────────────────────────────────────────

  const searchResults = useMemo(() => {
    if (!hasQuery) return { threads: [], tasks: [], sprints: [] };
    const q = inputValue.toLowerCase();

    const matchedThreads = threads.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.type.toLowerCase().includes(q) ||
        t.lastMessagePreview.toLowerCase().includes(q)
    );

    const matchedTasks = tasks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.status.toLowerCase().includes(q) ||
        t.priority.toLowerCase().includes(q) ||
        t.tags.some((tag) => tag.toLowerCase().includes(q)) ||
        (t.description?.toLowerCase().includes(q) ?? false)
    );

    const matchedSprints = sprints.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.status.toLowerCase().includes(q) ||
        (s.goal?.toLowerCase().includes(q) ?? false)
    );

    return {
      threads: matchedThreads,
      tasks: matchedTasks,
      sprints: matchedSprints,
    };
  }, [hasQuery, inputValue, threads, tasks, sprints]);

  const hasSearchResults =
    searchResults.threads.length > 0 ||
    searchResults.tasks.length > 0 ||
    searchResults.sprints.length > 0;

  // ─── Global keyboard listener ─────────────────────────────────────────

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        e.stopPropagation();
        setOpen((prev) => !prev);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Reset input when dialog closes
  useEffect(() => {
    if (!open) setInputValue("");
  }, [open]);

  // ─── Actions ──────────────────────────────────────────────────────────

  const runCommand = useCallback((command: () => void) => {
    setOpen(false);
    command();
  }, []);

  const navigate = useCallback(
    (href: string) => {
      runCommand(() => router.push(href));
    },
    [router, runCommand]
  );

  return (
    <Command.Dialog
      open={open}
      onOpenChange={setOpen}
      label="Global Command Menu"
      loop
      overlayClassName="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
      contentClassName={cn(
        "fixed left-[50%] top-[50%] z-50 w-full max-w-[640px] translate-x-[-50%] translate-y-[-50%]",
        "overflow-hidden rounded-xl border border-border bg-popover",
        "shadow-xl",
        "ring-1 ring-border/50"
      )}
    >
      {/* ── Search Input ───────────────────────────────────────────────── */}
      <div className="flex items-center gap-3 border-b border-border px-4 bg-muted/50">
        <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
        <Command.Input
          placeholder="Type a command or search..."
          value={inputValue}
          onValueChange={setInputValue}
          className={cn(
            "flex h-12 w-full bg-transparent text-sm text-foreground",
            "placeholder:text-muted-foreground",
            "outline-none border-0 ring-0 focus:ring-0 focus:outline-none focus-visible:outline-none focus-visible:ring-0"
          )}
        />
        <kbd className={cn("hidden sm:inline-flex", KBD_CLS, "ml-0")}>
          esc
        </kbd>
      </div>

      {/* ── Command List ───────────────────────────────────────────────── */}
      <Command.List
        className={cn(
          "max-h-[min(60vh,400px)] overflow-y-auto overflow-x-hidden",
          "p-2"
        )}
      >
        {/* Empty state — show AI fallback */}
        <Command.Empty className="py-4 px-2">
          <div className="flex flex-col items-center gap-3 py-6 text-sm text-muted-foreground">
            <p>No results found for &quot;{inputValue}&quot;</p>
          </div>
        </Command.Empty>

        {/* ── Recent section (when input is empty) ─────────────────── */}
        {!hasQuery && (
          <>
            <Command.Group heading="Recent" className={GROUP_HEADING_CLS}>
              {isLoading ? (
                <Command.Loading className="flex items-center justify-center py-4">
                  <Loader2 className="h-4 w-4 animate-spin text-[oklch(0.45_0_0)]" />
                </Command.Loading>
              ) : (
                <>
                  {threads.slice(0, 3).map((thread) => (
                    <Command.Item
                      key={`recent-thread-${thread.id}`}
                      value={`recent thread ${thread.title} ${thread.type}`}
                      keywords={[
                        thread.title,
                        thread.type,
                        thread.lastMessagePreview,
                      ]}
                      onSelect={() => navigate(`/chat/${thread.id}`)}
                      className={ITEM_CLS}
                    >
                      <MessageSquare className="h-4 w-4 shrink-0 text-[oklch(0.55_0_0)]" />
                      <div className="flex-1 min-w-0">
                        <span className="truncate block">{thread.title}</span>
                        <span className={PREVIEW_CLS}>
                          {thread.lastMessagePreview}
                        </span>
                      </div>
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium shrink-0",
                          THREAD_TYPE_STYLES[thread.type]
                        )}
                      >
                        {THREAD_TYPE_LABELS[thread.type]}
                      </span>
                    </Command.Item>
                  ))}
                  {tasks
                    .filter((t) => t.status === "running")
                    .slice(0, 3)
                    .map((task) => {
                      const statusConfig = TASK_STATUS_STYLES[task.status];
                      const StatusIcon = statusConfig.icon;
                      return (
                        <Command.Item
                          key={`recent-task-${task.id}`}
                          value={`recent task ${task.title} ${task.status}`}
                          keywords={[task.title, task.status]}
                          onSelect={() => navigate(`/tasks?task=${task.id}`)}
                          className={ITEM_CLS}
                        >
                          <StatusIcon
                            className={cn(
                              "h-4 w-4 shrink-0",
                              statusConfig.color
                            )}
                          />
                          <div className="flex-1 min-w-0">
                            <span className="truncate block">{task.title}</span>
                            <span className={PREVIEW_CLS}>
                              {task.description?.slice(0, 80)}
                            </span>
                          </div>
                          <span
                            className={cn(
                              "text-[11px] capitalize shrink-0",
                              statusConfig.color
                            )}
                          >
                            {task.status}
                          </span>
                        </Command.Item>
                      );
                    })}
                </>
              )}
            </Command.Group>

            <Command.Separator className={SEPARATOR_CLS} />
          </>
        )}

        {/* ── Navigation Group ─────────────────────────────────────── */}
        <Command.Group heading="Navigation" className={GROUP_HEADING_CLS}>
          {NAV_ITEMS.map((item) => (
            <Command.Item
              key={item.href}
              value={`navigate ${item.label}`}
              onSelect={() => navigate(item.href)}
              className={ITEM_CLS}
            >
              <item.icon className="h-4 w-4 shrink-0 text-[oklch(0.55_0_0)]" />
              <span className="flex-1">{item.label}</span>
              {item.shortcut && (
                <kbd className={KBD_CLS}>
                  <span className="text-[10px]">&#8984;</span>
                  {item.shortcut}
                </kbd>
              )}
            </Command.Item>
          ))}
        </Command.Group>

        <Command.Separator className={SEPARATOR_CLS} />

        {/* ── Actions Group ────────────────────────────────────────── */}
        <Command.Group heading="Actions" className={GROUP_HEADING_CLS}>
          <Command.Item
            value="new thread create"
            onSelect={() => navigate("/chat")}
            className={ITEM_CLS}
          >
            <Plus className="h-4 w-4 shrink-0 text-[oklch(0.55_0_0)]" />
            <span className="flex-1">New Thread</span>
            <kbd className={KBD_CLS}>
              <span className="text-[10px]">&#8984;</span>N
            </kbd>
          </Command.Item>

          <Command.Item
            value="new task create"
            onSelect={() => navigate("/tasks?new=true")}
            className={ITEM_CLS}
          >
            <FileText className="h-4 w-4 shrink-0 text-[oklch(0.55_0_0)]" />
            <span className="flex-1">New Task</span>
          </Command.Item>

          <Command.Item
            value="new sprint create"
            onSelect={() => navigate("/sprints?new=true")}
            className={ITEM_CLS}
          >
            <CalendarRange className="h-4 w-4 shrink-0 text-[oklch(0.55_0_0)]" />
            <span className="flex-1">New Sprint</span>
          </Command.Item>

          {/* Switch Workspace */}
          {workspaces.length > 1 &&
            workspaces
              .filter((ws) => ws.id !== currentWorkspace?.id)
              .map((ws) => (
                <Command.Item
                  key={ws.id}
                  value={`switch workspace ${ws.name}`}
                  keywords={["workspace", "switch", ws.name]}
                  onSelect={() =>
                    runCommand(() => {
                      setCurrentWorkspace(ws);
                    })
                  }
                  className={ITEM_CLS}
                >
                  <ArrowRightLeft className="h-4 w-4 shrink-0 text-[oklch(0.55_0_0)]" />
                  <span className="flex-1">
                    Switch to{" "}
                    <span className="font-medium text-[oklch(0.8_0_0)]">
                      {ws.name}
                    </span>
                  </span>
                </Command.Item>
              ))}

          <Command.Item
            value="toggle theme dark light"
            keywords={["theme", "dark", "light", "toggle", "appearance"]}
            onSelect={() =>
              runCommand(() => {
                setTheme(theme === "dark" ? "light" : "dark");
              })
            }
            className={ITEM_CLS}
          >
            <Sun className="h-4 w-4 shrink-0 text-[oklch(0.55_0_0)]" />
            <span className="flex-1">Toggle Theme</span>
          </Command.Item>
        </Command.Group>

        {/* ── Search Results (when query is active) ────────────────── */}
        {hasQuery && (
          <>
            <Command.Separator className={SEPARATOR_CLS} />

            {/* Search: Threads */}
            {searchResults.threads.length > 0 && (
              <Command.Group
                heading="Threads"
                className={GROUP_HEADING_CLS}
              >
                {searchResults.threads.map((thread) => (
                  <Command.Item
                    key={`search-thread-${thread.id}`}
                    value={`thread ${thread.title} ${thread.type} ${thread.lastMessagePreview}`}
                    keywords={[
                      thread.title,
                      thread.type,
                      thread.lastMessagePreview,
                    ]}
                    onSelect={() => navigate(`/chat/${thread.id}`)}
                    className={ITEM_CLS}
                  >
                    <MessageSquare className="h-4 w-4 shrink-0 text-[oklch(0.55_0_0)]" />
                    <div className="flex-1 min-w-0">
                      <span className="truncate block">{thread.title}</span>
                      <span className={PREVIEW_CLS}>
                        {thread.lastMessagePreview}
                      </span>
                    </div>
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium shrink-0",
                        THREAD_TYPE_STYLES[thread.type]
                      )}
                    >
                      {THREAD_TYPE_LABELS[thread.type]}
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {/* Search: Tasks */}
            {searchResults.tasks.length > 0 && (
              <Command.Group heading="Tasks" className={GROUP_HEADING_CLS}>
                {searchResults.tasks.map((task) => {
                  const statusConfig = TASK_STATUS_STYLES[task.status];
                  const StatusIcon = statusConfig.icon;
                  return (
                    <Command.Item
                      key={`search-task-${task.id}`}
                      value={`task ${task.title} ${task.status} ${task.priority} ${task.tags.join(" ")}`}
                      keywords={[
                        task.title,
                        task.status,
                        task.priority,
                        ...task.tags,
                      ]}
                      onSelect={() => navigate(`/tasks?task=${task.id}`)}
                      className={ITEM_CLS}
                    >
                      <StatusIcon
                        className={cn("h-4 w-4 shrink-0", statusConfig.color)}
                      />
                      <div className="flex-1 min-w-0">
                        <span className="truncate block">{task.title}</span>
                        <span className={PREVIEW_CLS}>
                          {task.description?.slice(0, 80)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={cn(
                            "h-2 w-2 rounded-full shrink-0",
                            PRIORITY_DOTS[task.priority]
                          )}
                          title={task.priority}
                        />
                        <span
                          className={cn(
                            "text-[11px] capitalize",
                            statusConfig.color
                          )}
                        >
                          {task.status}
                        </span>
                      </div>
                    </Command.Item>
                  );
                })}
              </Command.Group>
            )}

            {/* Search: Sprints */}
            {searchResults.sprints.length > 0 && (
              <Command.Group
                heading="Sprints"
                className={GROUP_HEADING_CLS}
              >
                {searchResults.sprints.map((sprint) => {
                  const doneCount = sprint.tasks.filter(
                    (t) => t.status === "done"
                  ).length;
                  return (
                    <Command.Item
                      key={`search-sprint-${sprint.id}`}
                      value={`sprint ${sprint.name} ${sprint.status} ${sprint.goal ?? ""}`}
                      keywords={[
                        sprint.name,
                        sprint.status,
                        sprint.goal ?? "",
                      ]}
                      onSelect={() =>
                        navigate(`/sprints/${sprint.id}`)
                      }
                      className={ITEM_CLS}
                    >
                      <CalendarRange className="h-4 w-4 shrink-0 text-[oklch(0.55_0_0)]" />
                      <div className="flex-1 min-w-0">
                        <span className="truncate block">{sprint.name}</span>
                        <span className={PREVIEW_CLS}>
                          {sprint.goal
                            ? sprint.goal.slice(0, 80)
                            : `${doneCount}/${sprint.tasks.length} tasks done`}
                        </span>
                      </div>
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium capitalize shrink-0",
                          SPRINT_STATUS_STYLES[sprint.status]
                        )}
                      >
                        {sprint.status}
                      </span>
                    </Command.Item>
                  );
                })}
              </Command.Group>
            )}

            {/* AI Chat Fallback */}
            <Command.Group heading="AI" className={GROUP_HEADING_CLS}>
              <Command.Item
                value={`ask ai ${inputValue}`}
                onSelect={() =>
                  navigate(
                    `/chat?q=${encodeURIComponent(inputValue.trim())}`
                  )
                }
                className={ITEM_CLS}
              >
                <Sparkles className="h-4 w-4 shrink-0 text-purple-400" />
                <div className="flex-1 min-w-0">
                  <span className="truncate block">
                    Ask AI:{" "}
                    <span className="text-[oklch(0.8_0_0)]">
                      &quot;{inputValue}&quot;
                    </span>
                  </span>
                  <span className={PREVIEW_CLS}>
                    Open a new thread with this query
                  </span>
                </div>
                <kbd className={KBD_CLS}>
                  &#8629;
                </kbd>
              </Command.Item>
            </Command.Group>
          </>
        )}

        {/* ── Threads & Tasks groups (when no query, for browsing) ── */}
        {!hasQuery && (
          <>
            <Command.Separator className={SEPARATOR_CLS} />

            <Command.Group
              heading="Threads"
              className={GROUP_HEADING_CLS}
            >
              {threadsLoading ? (
                <Command.Loading className="flex items-center justify-center py-4">
                  <Loader2 className="h-4 w-4 animate-spin text-[oklch(0.45_0_0)]" />
                </Command.Loading>
              ) : (
                threads.slice(0, 6).map((thread) => (
                  <Command.Item
                    key={thread.id}
                    value={`thread ${thread.title} ${thread.type}`}
                    keywords={[
                      thread.title,
                      thread.type,
                      thread.lastMessagePreview,
                    ]}
                    onSelect={() => navigate(`/chat/${thread.id}`)}
                    className={ITEM_CLS}
                  >
                    <MessageSquare className="h-4 w-4 shrink-0 text-[oklch(0.55_0_0)]" />
                    <div className="flex-1 min-w-0">
                      <span className="truncate block">{thread.title}</span>
                      <span className={PREVIEW_CLS}>
                        {thread.lastMessagePreview}
                      </span>
                    </div>
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium shrink-0",
                        THREAD_TYPE_STYLES[thread.type]
                      )}
                    >
                      {THREAD_TYPE_LABELS[thread.type]}
                    </span>
                  </Command.Item>
                ))
              )}
            </Command.Group>

            <Command.Separator className={SEPARATOR_CLS} />

            <Command.Group heading="Tasks" className={GROUP_HEADING_CLS}>
              {tasksLoading ? (
                <Command.Loading className="flex items-center justify-center py-4">
                  <Loader2 className="h-4 w-4 animate-spin text-[oklch(0.45_0_0)]" />
                </Command.Loading>
              ) : (
                tasks.slice(0, 8).map((task) => {
                  const statusConfig = TASK_STATUS_STYLES[task.status];
                  const StatusIcon = statusConfig.icon;
                  return (
                    <Command.Item
                      key={task.id}
                      value={`task ${task.title} ${task.status} ${task.priority} ${task.tags.join(" ")}`}
                      keywords={[
                        task.title,
                        task.status,
                        task.priority,
                        ...task.tags,
                      ]}
                      onSelect={() => navigate(`/tasks?task=${task.id}`)}
                      className={ITEM_CLS}
                    >
                      <StatusIcon
                        className={cn("h-4 w-4 shrink-0", statusConfig.color)}
                      />
                      <div className="flex-1 min-w-0">
                        <span className="truncate block">{task.title}</span>
                        <span className={PREVIEW_CLS}>
                          {task.description?.slice(0, 80)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={cn(
                            "h-2 w-2 rounded-full shrink-0",
                            PRIORITY_DOTS[task.priority]
                          )}
                          title={task.priority}
                        />
                        <span
                          className={cn(
                            "text-[11px] capitalize",
                            statusConfig.color
                          )}
                        >
                          {task.status}
                        </span>
                      </div>
                    </Command.Item>
                  );
                })
              )}
            </Command.Group>
          </>
        )}
      </Command.List>

      {/* ── Footer with keyboard hints ─────────────────────────────────── */}
      <div className="flex items-center gap-4 border-t border-border bg-muted/50 px-4 py-2.5">
        <div className="flex items-center gap-4 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <kbd className="inline-flex h-4 min-w-[16px] items-center justify-center rounded border border-border bg-background px-1 font-mono text-[10px]">
              &uarr;&darr;
            </kbd>
            Navigate
          </span>
          <span className="inline-flex items-center gap-1.5">
            <kbd className="inline-flex h-4 min-w-[16px] items-center justify-center rounded border border-border bg-background px-1 font-mono text-[10px]">
              &crarr;
            </kbd>
            Select
          </span>
          <span className="inline-flex items-center gap-1.5">
            <kbd className="inline-flex h-4 min-w-[16px] items-center justify-center rounded border border-border bg-background px-1 font-mono text-[10px]">
              tab
            </kbd>
            Section
          </span>
          <span className="inline-flex items-center gap-1.5">
            <kbd className="inline-flex h-4 min-w-[16px] items-center justify-center rounded border border-border bg-background px-1 font-mono text-[10px]">
              esc
            </kbd>
            Close
          </span>
        </div>
      </div>
    </Command.Dialog>
  );
}
