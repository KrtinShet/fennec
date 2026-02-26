import { useCallback, useEffect, useRef, useState } from "react";
import type { View } from "../components/Sidebar.js";
import type { Project, Task } from "../lib/types.js";
import { api } from "../lib/api.js";

export type CommandType = "search" | "navigate" | "create-task" | "execute-task" | "kill-agent";

export interface Command {
  type: CommandType;
  title?: string;
  view?: View;
  taskId?: string;
  sessionId?: string;
  query?: string;
}

export interface CommandResult {
  id: string;
  type: CommandType;
  label: string;
  description?: string;
  action: () => void;
}

const RECENT_KEY = "fennec:command-bar:recent";
const MAX_RECENT = 8;

const NAV_VIEWS: { id: View; label: string }[] = [
  { id: "dashboard", label: "Command Center" },
  { id: "projects", label: "Projects" },
  { id: "pipeline", label: "Pipeline" },
  { id: "activity", label: "Activity" },
  { id: "agents", label: "Agents" },
  { id: "diagrams", label: "Diagrams" },
  { id: "costs", label: "Costs" },
  { id: "settings", label: "Settings" },
];

function parseCommand(input: string): Command {
  const trimmed = input.trim();
  if (trimmed.toLowerCase().startsWith("create task:"))
    return { type: "create-task", title: trimmed.slice(12).trim() };
  if (trimmed.toLowerCase().startsWith("go to "))
    return { type: "navigate", view: trimmed.slice(6).trim() as View };
  if (trimmed.toLowerCase().startsWith("execute "))
    return { type: "execute-task", taskId: trimmed.slice(8).trim() };
  if (trimmed.toLowerCase().startsWith("kill "))
    return { type: "kill-agent", sessionId: trimmed.slice(5).trim() };
  return { type: "search", query: trimmed };
}

function fuzzyMatch(text: string, query: string): boolean {
  const lower = text.toLowerCase();
  const q = query.toLowerCase();
  let qi = 0;
  for (let i = 0; i < lower.length && qi < q.length; i++) {
    if (lower[i] === q[qi]) qi++;
  }
  return qi === q.length;
}

function loadRecent(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    if (raw) return JSON.parse(raw) as string[];
  } catch { /* ignore */ }
  return [];
}

function saveRecent(commands: string[]) {
  localStorage.setItem(RECENT_KEY, JSON.stringify(commands.slice(0, MAX_RECENT)));
}

export function useCommandBar(onNavigate: (view: View) => void) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [results, setResults] = useState<CommandResult[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [recentCommands, setRecentCommands] = useState<string[]>(loadRecent);
  const inputRef = useRef<HTMLInputElement>(null);
  const tasksCache = useRef<Task[]>([]);
  const projectsCache = useRef<Project[]>([]);

  // Fetch data for search when command bar opens
  useEffect(() => {
    if (!open) return;
    void api.tasks.list().then((t) => { tasksCache.current = t; }).catch(() => {});
    void api.projects.list().then((p) => { projectsCache.current = p; }).catch(() => {});
  }, [open]);

  // Focus input when opened
  useEffect(() => {
    if (open) {
      requestAnimationFrame(() => inputRef.current?.focus());
    } else {
      setInput("");
      setResults([]);
      setSelectedIndex(0);
    }
  }, [open]);

  // Keyboard shortcut: Cmd+K / Ctrl+K
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Build results when input changes
  useEffect(() => {
    if (!input.trim()) {
      // Show recent commands when empty
      const recents: CommandResult[] = recentCommands.map((cmd, i) => ({
        id: `recent-${i}`,
        type: "search" as CommandType,
        label: cmd,
        description: "Recent",
        action: () => { setInput(cmd); },
      }));
      setResults(recents);
      setSelectedIndex(0);
      return;
    }

    const cmd = parseCommand(input);
    const items: CommandResult[] = [];

    if (cmd.type === "create-task" && cmd.title) {
      items.push({
        id: "create-task",
        type: "create-task",
        label: `Create task: ${cmd.title}`,
        description: "New task",
        action: () => {
          // We need a projectId; pick first available
          const projectId = projectsCache.current[0]?.id;
          if (projectId) {
            void api.tasks.create({ projectId, title: cmd.title! }).catch(() => {});
          }
          addRecent(input);
          setOpen(false);
        },
      });
    } else if (cmd.type === "navigate") {
      const target = cmd.view?.toLowerCase() ?? "";
      const matched = NAV_VIEWS.filter((v) =>
        v.id.toLowerCase().includes(target) || v.label.toLowerCase().includes(target)
      );
      for (const v of matched) {
        items.push({
          id: `nav-${v.id}`,
          type: "navigate",
          label: `Go to ${v.label}`,
          description: "Navigation",
          action: () => {
            onNavigate(v.id);
            addRecent(input);
            setOpen(false);
          },
        });
      }
    } else if (cmd.type === "execute-task") {
      items.push({
        id: "execute-task",
        type: "execute-task",
        label: `Execute task ${cmd.taskId}`,
        description: "Agent command",
        action: () => {
          // Send to agent via API — the daemon handles execution
          if (cmd.taskId) {
            void api.agents.list().catch(() => {}); // placeholder
          }
          addRecent(input);
          setOpen(false);
        },
      });
    } else if (cmd.type === "kill-agent") {
      items.push({
        id: "kill-agent",
        type: "kill-agent",
        label: `Kill agent ${cmd.sessionId}`,
        description: "Agent command",
        action: () => {
          if (cmd.sessionId) {
            void api.agents.kill(cmd.sessionId).catch(() => {});
          }
          addRecent(input);
          setOpen(false);
        },
      });
    } else {
      // Search mode: fuzzy match tasks, projects, and nav views
      const query = cmd.query ?? "";

      for (const v of NAV_VIEWS) {
        if (fuzzyMatch(v.label, query)) {
          items.push({
            id: `nav-${v.id}`,
            type: "navigate",
            label: v.label,
            description: "View",
            action: () => {
              onNavigate(v.id);
              addRecent(input);
              setOpen(false);
            },
          });
        }
      }

      for (const task of tasksCache.current) {
        if (fuzzyMatch(task.title, query)) {
          items.push({
            id: `task-${task.id}`,
            type: "search",
            label: task.title,
            description: `Task - ${task.status}`,
            action: () => {
              onNavigate("pipeline");
              addRecent(input);
              setOpen(false);
            },
          });
        }
      }

      for (const project of projectsCache.current) {
        if (fuzzyMatch(project.name, query)) {
          items.push({
            id: `project-${project.id}`,
            type: "search",
            label: project.name,
            description: "Project",
            action: () => {
              onNavigate("projects");
              addRecent(input);
              setOpen(false);
            },
          });
        }
      }

      // Also offer "create task" for any free text
      if (query.length > 2) {
        items.push({
          id: "create-from-search",
          type: "create-task",
          label: `Create task: ${query}`,
          description: "Quick create",
          action: () => {
            const projectId = projectsCache.current[0]?.id;
            if (projectId) {
              void api.tasks.create({ projectId, title: query }).catch(() => {});
            }
            addRecent(input);
            setOpen(false);
          },
        });
      }
    }

    setResults(items.slice(0, 12));
    setSelectedIndex(0);
  }, [input, recentCommands, onNavigate]);

  const addRecent = useCallback((cmd: string) => {
    setRecentCommands((prev) => {
      const filtered = prev.filter((c) => c !== cmd);
      const next = [cmd, ...filtered].slice(0, MAX_RECENT);
      saveRecent(next);
      return next;
    });
  }, []);

  const executeSelected = useCallback(() => {
    const item = results[selectedIndex];
    if (item) item.action();
  }, [results, selectedIndex]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      executeSelected();
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    }
  }, [results.length, executeSelected]);

  return {
    open,
    setOpen,
    input,
    setInput,
    results,
    selectedIndex,
    inputRef,
    handleKeyDown,
    executeSelected,
  };
}
