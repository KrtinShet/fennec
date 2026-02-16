"use client";

import { useState, useMemo } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Bot,
  Calendar,
  CheckCircle2,
  ChevronDown,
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
  Send,
  Terminal,
  XCircle,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DiffView, type DiffLine } from "@/components/terminal/diff-view";
import { ModelBadge } from "@/components/model-selector";
import { HarnessBadge } from "@/components/agent-harness-selector";
import { PullCommandCard } from "@/components/pull-command-card";
import { VersionTimeline } from "@/components/version-timeline";
import { VisualPreview } from "@/components/visual-preview";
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

// ─── Mock data for detail page ──────────────────────────────────────────────

interface MockFileChange {
  path: string;
  additions: number;
  deletions: number;
  lines: DiffLine[];
}

const MOCK_DIFFS: Record<string, MockFileChange[]> = {
  tsk_a001: [
    {
      path: "src/auth/oauth.ts",
      additions: 42,
      deletions: 8,
      lines: [
        {
          type: "context",
          content:
            "import { generateCodeVerifier, generateCodeChallenge } from './pkce';",
          lineNumber: 1,
        },
        { type: "context", content: "", lineNumber: 2 },
        {
          type: "remove",
          content: "export async function initiateOAuth(provider: string) {",
          lineNumber: 3,
        },
        {
          type: "add",
          content:
            "export async function initiateOAuth(provider: OAuthProvider, options?: OAuthOptions) {",
          lineNumber: 3,
        },
        {
          type: "add",
          content: "  const codeVerifier = generateCodeVerifier();",
          lineNumber: 4,
        },
        {
          type: "add",
          content:
            "  const codeChallenge = await generateCodeChallenge(codeVerifier);",
          lineNumber: 5,
        },
        { type: "add", content: "", lineNumber: 6 },
        {
          type: "add",
          content: "  // Store verifier in session for exchange step",
          lineNumber: 7,
        },
        {
          type: "add",
          content: "  sessionStorage.setItem('pkce_verifier', codeVerifier);",
          lineNumber: 8,
        },
        { type: "context", content: "", lineNumber: 9 },
        {
          type: "context",
          content: "  const params = new URLSearchParams({",
          lineNumber: 10,
        },
        {
          type: "add",
          content: "    code_challenge: codeChallenge,",
          lineNumber: 11,
        },
        {
          type: "add",
          content: "    code_challenge_method: 'S256',",
          lineNumber: 12,
        },
        {
          type: "context",
          content: "    client_id: getClientId(provider),",
          lineNumber: 13,
        },
        {
          type: "context",
          content: "    redirect_uri: getRedirectUri(provider),",
          lineNumber: 14,
        },
      ],
    },
    {
      path: "src/middleware.ts",
      additions: 12,
      deletions: 3,
      lines: [
        {
          type: "context",
          content: "export function middleware(req: NextRequest) {",
          lineNumber: 18,
        },
        {
          type: "remove",
          content: "  const token = req.cookies.get('session');",
          lineNumber: 19,
        },
        {
          type: "add",
          content: "  const token = req.cookies.get('session')?.value;",
          lineNumber: 19,
        },
        {
          type: "add",
          content: "  if (!token) return redirectToLogin(req);",
          lineNumber: 20,
        },
        { type: "add", content: "", lineNumber: 21 },
        { type: "add", content: "  try {", lineNumber: 22 },
        {
          type: "add",
          content: "    const payload = verifyJWT(token);",
          lineNumber: 23,
        },
        {
          type: "add",
          content: "    if (payload.exp < Date.now() / 1000) {",
          lineNumber: 24,
        },
        {
          type: "add",
          content: "      return redirectToLogin(req);",
          lineNumber: 25,
        },
        { type: "add", content: "    }", lineNumber: 26 },
        {
          type: "context",
          content: "    return NextResponse.next();",
          lineNumber: 27,
        },
      ],
    },
    {
      path: "src/auth/pkce.ts",
      additions: 28,
      deletions: 0,
      lines: [
        {
          type: "add",
          content: "import { randomBytes, createHash } from 'crypto';",
          lineNumber: 1,
        },
        { type: "add", content: "", lineNumber: 2 },
        {
          type: "add",
          content: "export function generateCodeVerifier(): string {",
          lineNumber: 3,
        },
        {
          type: "add",
          content: "  return randomBytes(32).toString('base64url');",
          lineNumber: 4,
        },
        { type: "add", content: "}", lineNumber: 5 },
        { type: "add", content: "", lineNumber: 6 },
        {
          type: "add",
          content:
            "export async function generateCodeChallenge(verifier: string): Promise<string> {",
          lineNumber: 7,
        },
        {
          type: "add",
          content:
            "  const hash = createHash('sha256').update(verifier).digest();",
          lineNumber: 8,
        },
        {
          type: "add",
          content: "  return Buffer.from(hash).toString('base64url');",
          lineNumber: 9,
        },
        { type: "add", content: "}", lineNumber: 10 },
      ],
    },
  ],
};

const DEFAULT_DIFFS: MockFileChange[] = [
  {
    path: "src/components/feature.tsx",
    additions: 24,
    deletions: 6,
    lines: [
      {
        type: "context",
        content: "import { useState } from 'react';",
        lineNumber: 1,
      },
      { type: "remove", content: "export function Feature() {", lineNumber: 3 },
      {
        type: "add",
        content: "export function Feature({ config }: FeatureProps) {",
        lineNumber: 3,
      },
      {
        type: "add",
        content: "  const [state, setState] = useState(config.initial);",
        lineNumber: 4,
      },
      { type: "context", content: "", lineNumber: 5 },
      {
        type: "add",
        content: "  // Handle edge case for empty config",
        lineNumber: 6,
      },
      {
        type: "add",
        content: "  if (!config.enabled) return null;",
        lineNumber: 7,
      },
    ],
  },
  {
    path: "src/lib/utils.ts",
    additions: 8,
    deletions: 2,
    lines: [
      {
        type: "remove",
        content: "export function validate(input: string) {",
        lineNumber: 12,
      },
      {
        type: "add",
        content: "export function validate(input: string, strict = false) {",
        lineNumber: 12,
      },
      {
        type: "add",
        content:
          "  if (strict && !input.trim()) throw new Error('Empty input');",
        lineNumber: 13,
      },
      {
        type: "context",
        content: "  return input.length > 0;",
        lineNumber: 14,
      },
    ],
  },
];

const MOCK_EXECUTION_LOG: Record<string, string[]> = {
  tsk_a001: [
    "$ claude-code --task tsk_a001 --project baarazify-app",
    "[00:00] Analyzing task: Implement OAuth2 flow with PKCE",
    "[00:02] Reading existing auth module at src/auth/...",
    "[00:05] Planning changes: 3 files to modify, 1 new file",
    "[00:08] Creating src/auth/pkce.ts with PKCE utilities",
    "[00:15] Modifying src/auth/oauth.ts - adding PKCE parameters",
    "[00:22] Updating src/middleware.ts - JWT verification",
    "[00:34] Running test suite: 24 tests passed, 0 failed",
    "[00:38] Implementing GitHub OAuth callback handler",
    "[00:45] All acceptance criteria verified. Committing changes...",
  ],
};

const DEFAULT_LOG: string[] = [
  "$ fennec-agent --execute",
  "[00:00] Analyzing task requirements...",
  "[00:03] Reading project files...",
  "[00:08] Planning implementation...",
  "[00:12] Writing code changes...",
  "[00:25] Running tests...",
  "[00:30] Verifying acceptance criteria...",
];

// Cost breakdown mock
interface CostBreakdown {
  inputTokens: number;
  outputTokens: number;
  totalCost: number;
  model: string;
}

function getMockCostBreakdown(task: Task): CostBreakdown | null {
  if (!task.cost_usd || task.cost_usd <= 0) return null;
  const totalCost = task.cost_usd;
  const inputTokens = Math.round(totalCost * 18000 + Math.random() * 5000);
  const outputTokens = Math.round(totalCost * 4000 + Math.random() * 2000);
  const model = task.execution_target === "codex" ? "o3" : "claude-opus-4-6";
  return { inputTokens, outputTokens, totalCost, model };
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

  const [diffExpanded, setDiffExpanded] = useState<Record<string, boolean>>({});
  const [logExpanded, setLogExpanded] = useState(false);
  const [agentInput, setAgentInput] = useState("");
  const [agentMessages, setAgentMessages] = useState<
    Array<{ role: "user" | "agent"; content: string; time: string }>
  >([
    {
      role: "agent",
      content:
        "I've started working on this task. Currently analyzing the codebase to understand the existing structure.",
      time: "2:34 PM",
    },
    {
      role: "agent",
      content:
        "Found the relevant files. I'll be modifying 3 files and creating 1 new file.",
      time: "2:35 PM",
    },
    {
      role: "user",
      content: "Make sure to add proper error handling for the API calls",
      time: "2:36 PM",
    },
    {
      role: "agent",
      content:
        "Good call. I'll add try/catch blocks with proper error types and fallback handling for all API calls. I'll also add retry logic for transient failures.",
      time: "2:36 PM",
    },
    {
      role: "agent",
      content:
        "Implementation is 60% complete. Running tests now to verify the changes so far.",
      time: "2:40 PM",
    },
  ]);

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

  const costBreakdown = useMemo(() => {
    if (!task) return null;
    return getMockCostBreakdown(task);
  }, [task]);

  const fileChanges = MOCK_DIFFS[taskId] ?? DEFAULT_DIFFS;
  const executionLog = MOCK_EXECUTION_LOG[taskId] ?? DEFAULT_LOG;
  const taskVersions: Version[] = []; // TODO: fetch from API

  const toggleDiff = (path: string) => {
    setDiffExpanded((prev) => ({ ...prev, [path]: !prev[path] }));
  };

  const MOCK_AGENT_RESPONSES = [
    "Understood, I'll incorporate that into the implementation.",
    "Good point. Let me adjust the approach accordingly.",
    "I'm on it. This should be ready in a few minutes.",
    "Noted. I'll make sure to handle that edge case.",
    "That's a great suggestion. Updating the code now.",
  ];

  function handleAgentSend() {
    if (!agentInput.trim()) return;
    const now = new Date().toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });
    setAgentMessages((prev) => [
      ...prev,
      { role: "user", content: agentInput.trim(), time: now },
    ]);
    setAgentInput("");
    // Simulate agent response after a delay
    setTimeout(() => {
      const response =
        MOCK_AGENT_RESPONSES[
          Math.floor(Math.random() * MOCK_AGENT_RESPONSES.length)
        ];
      const responseTime = new Date().toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit",
      });
      setAgentMessages((prev) => [
        ...prev,
        { role: "agent", content: response, time: responseTime },
      ]);
    }, 1500);
  }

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

              {/* Execution Log */}
              <section>
                <button
                  type="button"
                  onClick={() => setLogExpanded(!logExpanded)}
                  className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors mb-3"
                >
                  {logExpanded ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" />
                  )}
                  <Terminal className="h-3.5 w-3.5" />
                  Agent Execution Log
                </button>
                {logExpanded && (
                  <div className="rounded-lg border border-border/30 bg-muted p-4 font-mono text-xs leading-[1.8] overflow-x-auto">
                    {executionLog.map((line, i) => (
                      <div
                        key={i}
                        className={cn(
                          line.startsWith("$")
                            ? "text-emerald-600 dark:text-emerald-400"
                            : line.includes("failed") || line.includes("Error")
                              ? "text-red-600 dark:text-red-400"
                              : line.includes("passed") ||
                                  line.includes("verified") ||
                                  line.includes("Committing")
                                ? "text-emerald-600/80 dark:text-emerald-400/80"
                                : "text-muted-foreground",
                        )}
                      >
                        {line}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </TabsContent>

            {/* Code Tab */}
            <TabsContent value="code" className="space-y-6">
              <section>
                <h2 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-1.5">
                  <FileCode2 className="h-3.5 w-3.5" />
                  Code Changes
                  <span className="text-[10px] text-muted-foreground/60 ml-1">
                    {fileChanges.length} file
                    {fileChanges.length !== 1 ? "s" : ""}
                  </span>
                </h2>
                <div className="space-y-2">
                  {fileChanges.map((file) => (
                    <div
                      key={file.path}
                      className="rounded-lg border border-border/30 overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => toggleDiff(file.path)}
                        className="w-full flex items-center gap-2 px-3 py-2 bg-muted/50 hover:bg-muted/70 transition-colors text-left"
                      >
                        {diffExpanded[file.path] ? (
                          <ChevronDown className="h-3 w-3 text-muted-foreground shrink-0" />
                        ) : (
                          <ChevronRight className="h-3 w-3 text-muted-foreground shrink-0" />
                        )}
                        <span className="text-[11px] font-mono text-muted-foreground flex-1 truncate">
                          {file.path}
                        </span>
                        <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 shrink-0">
                          +{file.additions}
                        </span>
                        <span className="text-[10px] font-mono text-red-600 dark:text-red-400 shrink-0">
                          -{file.deletions}
                        </span>
                      </button>
                      {diffExpanded[file.path] && (
                        <DiffView
                          filePath={file.path}
                          lines={file.lines}
                          className="border-0 rounded-none"
                        />
                      )}
                    </div>
                  ))}
                </div>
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
              <section className="flex flex-col h-[500px] rounded-lg border border-border/30 overflow-hidden">
                {/* Chat header */}
                <div className="flex items-center gap-2 px-4 py-3 border-b border-border/30 bg-muted/30">
                  <Bot className="h-4 w-4 text-violet-500" />
                  <span className="text-sm font-medium">
                    {agentLabel || "Agent"}
                  </span>
                  <Badge variant="outline" className="text-[10px] ml-auto">
                    {task.status === "running" ? "Online" : "Offline"}
                  </Badge>
                </div>

                {/* Messages area */}
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {agentMessages.map((msg, i) => (
                    <div
                      key={i}
                      className={cn(
                        "flex gap-3",
                        msg.role === "user" ? "justify-end" : "",
                      )}
                    >
                      {msg.role === "agent" && (
                        <div className="h-6 w-6 rounded-full bg-violet-500/20 flex items-center justify-center shrink-0">
                          <Bot className="h-3.5 w-3.5 text-violet-500" />
                        </div>
                      )}
                      <div
                        className={cn(
                          "max-w-[80%] rounded-lg px-3 py-2 text-sm",
                          msg.role === "user"
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted/50 border border-border/30",
                        )}
                      >
                        {msg.content}
                        <div
                          className={cn(
                            "text-[10px] mt-1",
                            msg.role === "user"
                              ? "text-primary-foreground/60"
                              : "text-muted-foreground/50",
                          )}
                        >
                          {msg.time}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Input area */}
                <div className="border-t border-border/30 p-3">
                  {task.status === "running" ? (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={agentInput}
                        onChange={(e) => setAgentInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            handleAgentSend();
                          }
                        }}
                        placeholder="Message the agent..."
                        className="flex-1 rounded-lg border border-border/50 bg-background px-3 py-2 text-sm placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-primary/50"
                      />
                      <button
                        onClick={handleAgentSend}
                        disabled={!agentInput.trim()}
                        className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-40"
                      >
                        <Send className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="text-center py-2 text-xs text-muted-foreground">
                      Agent is{" "}
                      {task.status === "done" ? "finished" : "not running"}.
                      Chat is available when task is in progress.
                    </div>
                  )}
                </div>
              </section>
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

          {/* Cost Breakdown */}
          {costBreakdown && (
            <Card className="border-border/30 bg-card/50">
              <CardContent className="p-4 space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Cost Breakdown
                </h3>
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Input tokens</span>
                    <span className="font-mono">
                      {costBreakdown.inputTokens.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Output tokens</span>
                    <span className="font-mono">
                      {costBreakdown.outputTokens.toLocaleString()}
                    </span>
                  </div>
                  <div className="border-t border-border/20 pt-2 flex items-center justify-between">
                    <span className="text-muted-foreground font-medium">
                      Total cost
                    </span>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400">
                      ${costBreakdown.totalCost.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Model</span>
                    <Badge
                      variant="outline"
                      className="text-[9px] rounded-full px-1.5 py-0"
                    >
                      {costBreakdown.model}
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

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
