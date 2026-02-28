"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Project, Task } from "@/lib/types";
import { api } from "@/lib/api";

export type CommandType = "search" | "navigate" | "create-task" | "execute-task" | "kill-agent" | "knowledge";

export interface CommandResult {
  id: string;
  type: CommandType;
  label: string;
  description?: string;
  action: () => void;
}

const RECENT_KEY = "fennec:command-bar:recent";
const MAX_RECENT = 8;

const NAV_ROUTES: { href: string; label: string }[] = [
  { href: "/", label: "Mission Control" },
  { href: "/projects", label: "Projects" },
  { href: "/chat", label: "Chat" },
  { href: "/terminal", label: "Terminal" },
  { href: "/costs", label: "Costs" },
  { href: "/settings", label: "Settings" },
];

function parseCommand(input: string): { type: CommandType; title?: string; href?: string; taskId?: string; sessionId?: string; query?: string } {
  const trimmed = input.trim();
  if (trimmed.toLowerCase().startsWith("create task:"))
    return { type: "create-task", title: trimmed.slice(12).trim() };
  if (trimmed.toLowerCase().startsWith("go to "))
    return { type: "navigate", href: trimmed.slice(6).trim() };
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
    if (typeof window === "undefined") return [];
    const raw = localStorage.getItem(RECENT_KEY);
    if (raw) return JSON.parse(raw) as string[];
  } catch { /* ignore */ }
  return [];
}

function saveRecent(commands: string[]) {
  localStorage.setItem(RECENT_KEY, JSON.stringify(commands.slice(0, MAX_RECENT)));
}

export function useCommandBar() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [results, setResults] = useState<CommandResult[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [recentCommands, setRecentCommands] = useState<string[]>(loadRecent);
  const inputRef = useRef<HTMLInputElement>(null);
  const tasksCache = useRef<Task[]>([]);
  const projectsCache = useRef<Project[]>([]);
  const [knowledgeResults, setKnowledgeResults] = useState<CommandResult[]>([]);
  const knowledgeDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  const addRecent = useCallback((cmd: string) => {
    setRecentCommands((prev) => {
      const filtered = prev.filter((c) => c !== cmd);
      const next = [cmd, ...filtered].slice(0, MAX_RECENT);
      saveRecent(next);
      return next;
    });
  }, []);

  // Debounced knowledge search
  useEffect(() => {
    if (knowledgeDebounce.current) clearTimeout(knowledgeDebounce.current);
    const query = input.trim();
    if (query.length < 4 || parseCommand(input).type !== "search") {
      setKnowledgeResults([]);
      return;
    }
    knowledgeDebounce.current = setTimeout(() => {
      void api.knowledge.search(query, undefined, 3).then((hits) => {
        setKnowledgeResults(hits.map((hit) => ({
          id: `knowledge-${hit.id}`,
          type: "knowledge" as CommandType,
          label: hit.content.slice(0, 80),
          description: `${hit.type} — ${hit.projectId.slice(0, 8)}`,
          action: () => {
            router.push(`/projects/${hit.projectId}`);
            addRecent(input);
            setOpen(false);
          },
        })));
      }).catch(() => setKnowledgeResults([]));
    }, 300);
    return () => { if (knowledgeDebounce.current) clearTimeout(knowledgeDebounce.current); };
  }, [input, router, addRecent]);

  // Build results when input changes
  useEffect(() => {
    if (!input.trim()) {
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
          const projectId = projectsCache.current[0]?.id;
          if (projectId) {
            void api.tasks.create({ projectId, title: cmd.title! }).catch(() => {});
          }
          addRecent(input);
          setOpen(false);
        },
      });
    } else if (cmd.type === "navigate") {
      const target = cmd.href?.toLowerCase() ?? "";
      const matched = NAV_ROUTES.filter((v) =>
        v.href.toLowerCase().includes(target) || v.label.toLowerCase().includes(target)
      );
      for (const v of matched) {
        items.push({
          id: `nav-${v.href}`,
          type: "navigate",
          label: `Go to ${v.label}`,
          description: "Navigation",
          action: () => {
            router.push(v.href);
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
          if (cmd.taskId) {
            void api.tasks.execute(cmd.taskId).catch(() => {});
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
      const query = cmd.query ?? "";

      for (const v of NAV_ROUTES) {
        if (fuzzyMatch(v.label, query)) {
          items.push({
            id: `nav-${v.href}`,
            type: "navigate",
            label: v.label,
            description: "View",
            action: () => {
              router.push(v.href);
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
              router.push(`/projects/${task.projectId}/board`);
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
              router.push(`/projects/${project.id}`);
              addRecent(input);
              setOpen(false);
            },
          });
        }
      }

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

    // Append knowledge results
    for (const kr of knowledgeResults) {
      items.push(kr);
    }

    setResults(items.slice(0, 12));
    setSelectedIndex(0);
  }, [input, recentCommands, addRecent, router, knowledgeResults]);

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
  };
}
