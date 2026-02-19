"use client";

import { useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Command } from "cmdk";
import {
  Search,
  LayoutGrid,
  FolderKanban,
  CalendarRange,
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
  History,
  Trash2,
  CreditCard,
  Plug,
  User,
  Folder,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/contexts/workspace-context";
import { useGetThreads } from "@/api/thread";
import { useGetTasks } from "@/api/task";
import { useGetSprints } from "@/api/sprint";
import { useGetProjects } from "@/api/project";
import { useProject } from "@/contexts/project-context";
import { useCommandBar } from "@/hooks/use-command-bar";
import type { ThreadType } from "@/types/chat";
import type { TaskStatus, TaskPriority } from "@/types/task";
import type { SprintStatus } from "@/types/sprint";

// ─── Shared styles ──────────────────────────────────────────────────────────

const GROUP_HEADING_CLS =
  "[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:select-none";

const ITEM_CLS = cn(
  "flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm text-muted-foreground cursor-pointer select-none",
  "aria-selected:bg-accent aria-selected:text-accent-foreground",
  "hover:bg-accent/50",
  "transition-colors duration-75",
);

const KBD_CLS =
  "ml-auto inline-flex h-5 items-center gap-0.5 rounded border border-border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground";

const SEPARATOR_CLS = "mx-2 my-1.5 h-px bg-border";

const PREVIEW_CLS =
  "text-[11px] text-muted-foreground/60 truncate max-w-[200px]";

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

// ─── Settings pages ─────────────────────────────────────────────────────────

const SETTINGS_PAGES = [
  {
    tab: "general",
    icon: Settings,
    label: "General Settings",
    keywords: ["settings", "general", "preferences", "theme"],
  },
  {
    tab: "workspace",
    icon: Home,
    label: "Workspace Settings",
    keywords: ["settings", "workspace", "organization"],
  },
  {
    tab: "integrations",
    icon: Plug,
    label: "Integrations",
    keywords: ["settings", "integrations", "github", "connect"],
  },
  {
    tab: "account",
    icon: User,
    label: "Account Settings",
    keywords: ["settings", "account", "profile", "password"],
  },
  {
    tab: "billing",
    icon: CreditCard,
    label: "Billing",
    keywords: ["settings", "billing", "plan", "subscription", "payment"],
  },
];

// ─── CommandBar Component ───────────────────────────────────────────────────

export function CommandBar() {
  const { open, setOpen, recentItems, addRecent, clearRecent } =
    useCommandBar();
  const inputRef = useRef("");
  const router = useRouter();
  const { theme, setTheme } = useTheme();

  // Data hooks
  const { currentWorkspace, workspaces } = useWorkspace();
  const { currentProject } = useProject();
  const wsId = currentWorkspace?.id ?? "";
  const projectId = currentProject?.id ?? "";
  const { threads, threadsLoading } = useGetThreads(projectId, wsId);
  const { tasks, tasksLoading } = useGetTasks(projectId, wsId);
  const { sprints, sprintsLoading } = useGetSprints(projectId);
  const { projects, projectsLoading } = useGetProjects(wsId);

  // ─── Actions ──────────────────────────────────────────────────────────

  const runCommand = useCallback(
    (command: () => void) => {
      setOpen(false);
      command();
    },
    [setOpen],
  );

  const navigateWithRecent = useCallback(
    (
      href: string,
      item: {
        id: string;
        type: "thread" | "task" | "sprint" | "navigation";
        label: string;
      },
    ) => {
      addRecent({ ...item, href });
      runCommand(() => router.push(href));
    },
    [router, runCommand, addRecent],
  );

  const navigate = useCallback(
    (href: string) => {
      runCommand(() => router.push(href));
    },
    [router, runCommand],
  );

  // cmdk handles its own filtering, but we use shouldFilter={false} for search mode
  // to use fuse.js results instead. We track the input value via a ref + the filter function.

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
        "ring-1 ring-border/50",
      )}
    >
      {/* ── Search Input ───────────────────────────────────────────────── */}
      <div className="flex items-center gap-3 border-b border-border px-4 bg-muted/50">
        <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
        <Command.Input
          placeholder="Type a command or search..."
          onValueChange={(v) => {
            inputRef.current = v;
          }}
          className={cn(
            "flex h-12 w-full bg-transparent text-sm text-foreground",
            "placeholder:text-muted-foreground",
            "outline-none border-0 ring-0 focus:ring-0 focus:outline-none focus-visible:outline-none focus-visible:ring-0",
          )}
        />
        <kbd className={cn("hidden sm:inline-flex", KBD_CLS, "ml-0")}>esc</kbd>
      </div>

      {/* ── Command List ───────────────────────────────────────────────── */}
      <Command.List
        className={cn(
          "max-h-[min(60vh,400px)] overflow-y-auto overflow-x-hidden",
          "p-2",
        )}
      >
        {/* Empty state */}
        <Command.Empty className="py-4 px-2">
          <div className="flex flex-col items-center gap-3 py-6 text-sm text-muted-foreground">
            <p>No results found</p>
          </div>
        </Command.Empty>

        {/* ── Recent history (localStorage) ──────────────────────────── */}
        {recentItems.length > 0 && (
          <>
            <Command.Group heading="Recent" className={GROUP_HEADING_CLS}>
              {recentItems.map((item) => (
                <Command.Item
                  key={`recent-${item.id}-${item.timestamp}`}
                  value={`recent ${item.label}`}
                  onSelect={() => navigate(item.href)}
                  className={ITEM_CLS}
                >
                  <History className="h-4 w-4 shrink-0 text-[oklch(0.55_0_0)]" />
                  <span className="flex-1 truncate">{item.label}</span>
                  <span className="text-[10px] text-muted-foreground/50 capitalize shrink-0">
                    {item.type}
                  </span>
                </Command.Item>
              ))}
              <Command.Item
                value="clear recent history"
                onSelect={() => clearRecent()}
                className={cn(ITEM_CLS, "text-muted-foreground/50")}
              >
                <Trash2 className="h-3.5 w-3.5 shrink-0" />
                <span className="flex-1 text-xs">Clear recent</span>
              </Command.Item>
            </Command.Group>

            <Command.Separator className={SEPARATOR_CLS} />
          </>
        )}

        {/* ── Quick Actions ──────────────────────────────────────────── */}
        <Command.Group heading="Actions" className={GROUP_HEADING_CLS}>
          <Command.Item
            value="new thread create"
            onSelect={() =>
              navigateWithRecent("/chat", {
                id: "action-new-thread",
                type: "navigation",
                label: "New Thread",
              })
            }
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
            onSelect={() =>
              navigateWithRecent("/tasks?new=true", {
                id: "action-new-task",
                type: "navigation",
                label: "New Task",
              })
            }
            className={ITEM_CLS}
          >
            <FileText className="h-4 w-4 shrink-0 text-[oklch(0.55_0_0)]" />
            <span className="flex-1">New Task</span>
          </Command.Item>

          <Command.Item
            value="new sprint create"
            onSelect={() =>
              navigateWithRecent("/sprints?new=true", {
                id: "action-new-sprint",
                type: "navigation",
                label: "New Sprint",
              })
            }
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
                      // TODO: implement workspace switching with new API
                      console.log("Switch workspace to:", ws.id);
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

        <Command.Separator className={SEPARATOR_CLS} />

        {/* ── Navigation Group ─────────────────────────────────────── */}
        <Command.Group heading="Navigation" className={GROUP_HEADING_CLS}>
          {NAV_ITEMS.map((item) => (
            <Command.Item
              key={item.href}
              value={`navigate ${item.label}`}
              onSelect={() =>
                navigateWithRecent(item.href, {
                  id: `nav-${item.href}`,
                  type: "navigation",
                  label: item.label,
                })
              }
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

        {/* ── Threads (fuzzy-searchable) ─────────────────────────────── */}
        <Command.Group heading="Threads" className={GROUP_HEADING_CLS}>
          {threadsLoading ? (
            <Command.Loading className="flex items-center justify-center py-4">
              <Loader2 className="h-4 w-4 animate-spin text-[oklch(0.45_0_0)]" />
            </Command.Loading>
          ) : (
            threads.slice(0, 6).map((thread) => (
              <Command.Item
                key={thread.id}
                value={`thread ${thread.id} ${thread.title ?? ""} ${thread.type} ${thread.lastMessagePreview ?? ""}`}
                keywords={[
                  thread.id,
                  thread.title ?? "",
                  thread.type,
                  thread.lastMessagePreview ?? "",
                ]}
                onSelect={() =>
                  navigateWithRecent(`/chat/${thread.id}`, {
                    id: thread.id,
                    type: "thread",
                    label: thread.title ?? "Untitled",
                  })
                }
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
                    THREAD_TYPE_STYLES[thread.type],
                  )}
                >
                  {THREAD_TYPE_LABELS[thread.type]}
                </span>
              </Command.Item>
            ))
          )}
        </Command.Group>

        <Command.Separator className={SEPARATOR_CLS} />

        {/* ── Tasks (fuzzy-searchable) ───────────────────────────────── */}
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
                  value={`task ${task.id} ${task.title} ${task.status} ${task.priority} ${task.tags.join(" ")}`}
                  keywords={[
                    task.id,
                    task.title,
                    task.status,
                    task.priority,
                    ...task.tags,
                  ]}
                  onSelect={() =>
                    navigateWithRecent(`/tasks?task=${task.id}`, {
                      id: task.id,
                      type: "task",
                      label: task.title,
                    })
                  }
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
                        PRIORITY_DOTS[task.priority],
                      )}
                      title={task.priority}
                    />
                    <span
                      className={cn(
                        "text-[11px] capitalize",
                        statusConfig.color,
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

        <Command.Separator className={SEPARATOR_CLS} />

        {/* ── Sprints (fuzzy-searchable) ─────────────────────────────── */}
        <Command.Group heading="Sprints" className={GROUP_HEADING_CLS}>
          {sprintsLoading ? (
            <Command.Loading className="flex items-center justify-center py-4">
              <Loader2 className="h-4 w-4 animate-spin text-[oklch(0.45_0_0)]" />
            </Command.Loading>
          ) : (
            sprints.slice(0, 5).map((sprint) => {
              const tasks = sprint.tasks ?? [];
              const doneCount = tasks.filter((t) => t.status === "done").length;
              return (
                <Command.Item
                  key={sprint.id}
                  value={`sprint ${sprint.name} ${sprint.status} ${sprint.goal ?? ""}`}
                  keywords={[sprint.name, sprint.status, sprint.goal ?? ""]}
                  onSelect={() =>
                    navigateWithRecent(`/sprints/${sprint.id}`, {
                      id: sprint.id,
                      type: "sprint" as const,
                      label: sprint.name,
                    })
                  }
                  className={ITEM_CLS}
                >
                  <CalendarRange className="h-4 w-4 shrink-0 text-[oklch(0.55_0_0)]" />
                  <div className="flex-1 min-w-0">
                    <span className="truncate block">{sprint.name}</span>
                    <span className={PREVIEW_CLS}>
                      {sprint.goal
                        ? sprint.goal.slice(0, 80)
                        : `${doneCount}/${tasks.length} tasks done`}
                    </span>
                  </div>
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium capitalize shrink-0",
                      SPRINT_STATUS_STYLES[sprint.status],
                    )}
                  >
                    {sprint.status}
                  </span>
                </Command.Item>
              );
            })
          )}
        </Command.Group>

        {/* ── Projects ────────────────────────────────────────────────── */}
        <Command.Group heading="Projects" className={GROUP_HEADING_CLS}>
          {projectsLoading ? (
            <Command.Loading className="flex items-center justify-center py-4">
              <Loader2 className="h-4 w-4 animate-spin text-[oklch(0.45_0_0)]" />
            </Command.Loading>
          ) : (
            projects.slice(0, 6).map((project) => (
              <Command.Item
                key={project.id}
                value={`project ${project.id} ${project.name}`}
                keywords={[
                  project.id,
                  project.name,
                  ...(project.languages ?? []),
                ]}
                onSelect={() =>
                  navigateWithRecent(`/projects/${project.id}`, {
                    id: project.id,
                    type: "navigation",
                    label: project.name,
                  })
                }
                className={ITEM_CLS}
              >
                <Folder className="h-4 w-4 shrink-0 text-[oklch(0.55_0_0)]" />
                <div className="flex-1 min-w-0">
                  <span className="truncate block">{project.name}</span>
                  <span className={PREVIEW_CLS}>
                    {project.task_count} tasks
                    {project.description
                      ? ` · ${project.description.slice(0, 60)}`
                      : ""}
                  </span>
                </div>
                <span
                  className={cn(
                    "inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium shrink-0",
                    project.status === "active"
                      ? "bg-green-500/20 text-green-300"
                      : project.status === "error"
                        ? "bg-red-500/20 text-red-300"
                        : "bg-zinc-500/20 text-zinc-400",
                  )}
                >
                  {project.status}
                </span>
              </Command.Item>
            ))
          )}
        </Command.Group>

        <Command.Separator className={SEPARATOR_CLS} />

        {/* ── Settings Pages ─────────────────────────────────────────── */}
        <Command.Group heading="Settings" className={GROUP_HEADING_CLS}>
          {SETTINGS_PAGES.map((page) => (
            <Command.Item
              key={page.tab}
              value={`settings ${page.label} ${page.keywords.join(" ")}`}
              keywords={page.keywords}
              onSelect={() =>
                navigateWithRecent(`/settings?tab=${page.tab}`, {
                  id: `settings-${page.tab}`,
                  type: "navigation",
                  label: page.label,
                })
              }
              className={ITEM_CLS}
            >
              <page.icon className="h-4 w-4 shrink-0 text-[oklch(0.55_0_0)]" />
              <span className="flex-1">{page.label}</span>
            </Command.Item>
          ))}
        </Command.Group>

        <Command.Separator className={SEPARATOR_CLS} />

        {/* ── AI Chat Fallback ───────────────────────────────────────── */}
        <Command.Separator className={SEPARATOR_CLS} />
        <Command.Group heading="AI" className={GROUP_HEADING_CLS}>
          <Command.Item
            value="ask ai assistant chat"
            onSelect={() => {
              const q = inputRef.current.trim();
              if (q) {
                navigate(`/chat?q=${encodeURIComponent(q)}`);
              } else {
                navigate("/chat");
              }
            }}
            className={ITEM_CLS}
          >
            <Sparkles className="h-4 w-4 shrink-0 text-purple-400" />
            <span className="flex-1">Ask AI</span>
            <kbd className={KBD_CLS}>&#8629;</kbd>
          </Command.Item>
        </Command.Group>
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
