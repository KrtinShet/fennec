// ─── Mock Data for Fennec v2 ───────────────────────────────────────────────
// This file provides comprehensive mock data for all entities in the system.
// All types are imported from src/types/* or defined inline where needed.

import type { Workspace } from "@/contexts/workspace-context";
import type { Project } from "@/types/project";
import type { Task } from "@/types/task";
import type { SprintWithTasks } from "@/types/sprint";
import type {
  Thread,
  Message,
  TaskProposal,
  RequirementSummary,
  DecisionLog,
} from "@/types/chat";
import type { ActivityEvent } from "@/types/activity";
import type { CostSummary } from "@/types/cost";
import type { Flow, FlowTemplate, FlowRun } from "@/types/flow";

// ─── Inline supplementary types ────────────────────────────────────────────

export type ThreadType =
  | "meeting_notes"
  | "brainstorm"
  | "planning"
  | "debug"
  | "freeform";

export interface ExtendedThread extends Thread {
  type: ThreadType;
  messageCount: number;
  lastMessagePreview: string;
}

// Note: Thread base type now includes status: "active" | "archived"

export interface AgentRun {
  taskId: string;
  agentName: string;
  model: string;
  progress: number;
  currentAction: string;
  elapsedMs: number;
  filesChanged: number;
}

export interface CostTimeSeriesPoint {
  date: string; // YYYY-MM-DD
  worker_usd: number;
  brain_usd: number;
  total_usd: number;
}

export interface TaskCost {
  taskId: string;
  taskTitle: string;
  cost_usd: number;
  model: string;
}

export interface WorkspaceCostData {
  summary: CostSummary;
  budgetLimit: number;
  timeSeries: CostTimeSeriesPoint[];
  taskCosts: TaskCost[];
}

export interface ExtendedWorkspace extends Workspace {
  accent: string;
  type: "service_client" | "product" | "solo";
}

export interface ExtendedProject extends Project {
  workspace_id: string;
  description: string;
  languages: string[];
  task_count: number;
  running_tasks: number;
  status: "active" | "idle" | "error";
  cost_usd: number;
}

export interface ExtendedRepository {
  id: string;
  project_id: string;
  project_name: string;
  workspace_id: string;
  url: string;
  owner: string | null;
  name: string;
  default_branch: string;
  label: string;
  languages: string[];
  last_commit: string | null;
  last_commit_at: string | null;
  status: "active" | "inactive";
}

// ─── Helper: relative timestamps ───────────────────────────────────────────

function hoursAgo(h: number): string {
  return new Date(Date.now() - h * 3600_000).toISOString();
}

function daysAgo(d: number): string {
  return new Date(Date.now() - d * 86_400_000).toISOString();
}

function minutesAgo(m: number): string {
  return new Date(Date.now() - m * 60_000).toISOString();
}

function dateStr(daysBack: number): string {
  const d = new Date(Date.now() - daysBack * 86_400_000);
  return d.toISOString().slice(0, 10);
}

// ─── Workspace IDs ─────────────────────────────────────────────────────────

const WS_ACME = "ws_a1b2c3d4";
const WS_MYAPP = "ws_e5f6a7b8";
const WS_SIDE = "ws_c9d0e1f2";

// ─── Project IDs ───────────────────────────────────────────────────────────

const PROJ_ACME_FE = "proj_ac01fe";
const PROJ_MYAPP_WEB = "proj_my01web";
const PROJ_OSS_LIB = "proj_os01lib";
const PROJ_PXL_GPU = "proj_px02gpu";
const PROJ_PXL_API = "proj_px03api";

// ─── Sprint IDs ────────────────────────────────────────────────────────────

const SPRINT_AUTH = "spr_auth_v1";
const SPRINT_API = "spr_api_v2";
const SPRINT_W12 = "spr_week_12";

// ─── Thread IDs ────────────────────────────────────────────────────────────

const THREAD_Q1 = "thr_q1review";
const THREAD_NOTIF = "thr_notif";
const THREAD_OAUTH = "thr_oauth";
const THREAD_LOGIN = "thr_login";
const THREAD_CSV = "thr_csv";
const THREAD_ARCH = "thr_arch";

// ═══════════════════════════════════════════════════════════════════════════
// WORKSPACES
// ═══════════════════════════════════════════════════════════════════════════

export const MOCK_WORKSPACES: ExtendedWorkspace[] = [
  {
    id: WS_ACME,
    name: "Baarazify",
    description:
      "AI-powered recruitment platform — ATS, matching engine, analytics",
    accent: "#FF6B2B",
    type: "service_client",
  },
  {
    id: WS_MYAPP,
    name: "ODX",
    description: "Decentralized exchange — order book, trading engine, custody",
    accent: "#8B5CF6",
    type: "product",
  },
  {
    id: WS_SIDE,
    name: "PXL Node",
    description:
      "Distributed pixel rendering pipeline — GPU nodes, scheduler, API",
    accent: "#06B6D4",
    type: "solo",
  },
];

// ═══════════════════════════════════════════════════════════════════════════
// PROJECTS
// ═══════════════════════════════════════════════════════════════════════════

export const MOCK_PROJECTS: ExtendedProject[] = [
  {
    id: PROJ_ACME_FE,
    workspace_id: WS_ACME,
    name: "baarazify-app",
    path: "/repos/baarazify/app",
    description:
      "Next.js recruitment platform with AI matching, job board, and applicant tracking",
    languages: ["TypeScript", "CSS", "HTML"],
    priority: 1,
    active: true,
    executor: "claude_code",
    model: "claude-opus-4-6",
    task_count: 10,
    running_tasks: 2,
    status: "active",
    cost_usd: 1.75,
  },
  {
    id: PROJ_MYAPP_WEB,
    workspace_id: WS_MYAPP,
    name: "odx-exchange",
    path: "/repos/odx/exchange",
    description:
      "Full-stack DEX with Next.js frontend, Rust trading engine, and custody integration",
    languages: ["TypeScript", "Rust", "SQL", "CSS"],
    priority: 1,
    active: true,
    executor: "claude_code",
    model: "claude-opus-4-6",
    task_count: 7,
    running_tasks: 1,
    status: "active",
    cost_usd: 1.08,
  },
  {
    id: PROJ_OSS_LIB,
    workspace_id: WS_SIDE,
    name: "pxl-scheduler",
    path: "/repos/pxl/scheduler",
    description:
      "Job scheduler for distributed GPU rendering — queue management, worker orchestration",
    languages: ["TypeScript", "Rust"],
    priority: 1,
    active: true,
    executor: "claude_code",
    model: "claude-sonnet-4-5-20250929",
    task_count: 3,
    running_tasks: 1,
    status: "active",
    cost_usd: 0.31,
  },
  {
    id: PROJ_PXL_GPU,
    workspace_id: WS_SIDE,
    name: "pxl-gpu-runtime",
    path: "/repos/pxl/gpu-runtime",
    description:
      "GPU compute runtime with CUDA/Metal backends and shader compilation pipeline",
    languages: ["Rust", "CUDA", "TOML"],
    priority: 1,
    active: true,
    executor: "claude_code",
    model: "claude-opus-4-6",
    task_count: 2,
    running_tasks: 1,
    status: "active",
    cost_usd: 0.45,
  },
  {
    id: PROJ_PXL_API,
    workspace_id: WS_SIDE,
    name: "pxl-api",
    path: "/repos/pxl/api",
    description:
      "REST/GraphQL API for submitting render jobs and managing GPU node fleet",
    languages: ["TypeScript", "SQL"],
    priority: 2,
    active: true,
    executor: "claude_code",
    model: "claude-sonnet-4-5-20250929",
    task_count: 1,
    running_tasks: 0,
    status: "idle",
    cost_usd: 0.18,
  },
];

// ═══════════════════════════════════════════════════════════════════════════
// REPOSITORIES
// ═══════════════════════════════════════════════════════════════════════════

const REPO_ACME_APP = "repo_ac01fe_1";
const REPO_ODX_WEB = "repo_odx_web";
const REPO_ODX_ENGINE = "repo_odx_engine";
const REPO_PXL_SCHED = "repo_pxl_sched";
const REPO_PXL_QUEUE = "repo_pxl_queue";
const REPO_PXL_GPU = "repo_pxl_gpu";
const REPO_PXL_SHADERS = "repo_pxl_shaders";
const REPO_PXL_API = "repo_pxl_api";

export const MOCK_REPOSITORIES: ExtendedRepository[] = [
  {
    id: REPO_ACME_APP,
    project_id: PROJ_ACME_FE,
    project_name: "baarazify-app",
    workspace_id: WS_ACME,
    url: "git@github.com:baarazify/app.git",
    owner: "baarazify",
    name: "app",
    default_branch: "main",
    label: "App",
    languages: ["TypeScript", "CSS", "HTML"],
    last_commit: "feat: implement PKCE challenge generation",
    last_commit_at: hoursAgo(2),
    status: "active",
  },
  {
    id: REPO_ODX_WEB,
    project_id: PROJ_MYAPP_WEB,
    project_name: "odx-exchange",
    workspace_id: WS_MYAPP,
    url: "git@github.com:odx-exchange/web.git",
    owner: "odx-exchange",
    name: "web",
    default_branch: "main",
    label: "Frontend",
    languages: ["TypeScript", "CSS"],
    last_commit: "feat: add step 2 workspace creation form",
    last_commit_at: hoursAgo(1),
    status: "active",
  },
  {
    id: REPO_ODX_ENGINE,
    project_id: PROJ_MYAPP_WEB,
    project_name: "odx-exchange",
    workspace_id: WS_MYAPP,
    url: "git@github.com:odx-exchange/engine.git",
    owner: "odx-exchange",
    name: "engine",
    default_branch: "main",
    label: "Trading Engine",
    languages: ["Rust", "SQL"],
    last_commit: "fix: order matching race condition",
    last_commit_at: hoursAgo(4),
    status: "active",
  },
  {
    id: REPO_PXL_SCHED,
    project_id: PROJ_OSS_LIB,
    project_name: "pxl-scheduler",
    workspace_id: WS_SIDE,
    url: "git@github.com:pxl-node/scheduler.git",
    owner: "pxl-node",
    name: "scheduler",
    default_branch: "main",
    label: "Scheduler",
    languages: ["TypeScript", "Rust"],
    last_commit: "feat: implement priority queue for render jobs",
    last_commit_at: minutesAgo(30),
    status: "active",
  },
  {
    id: REPO_PXL_QUEUE,
    project_id: PROJ_OSS_LIB,
    project_name: "pxl-scheduler",
    workspace_id: WS_SIDE,
    url: "git@github.com:pxl-node/queue.git",
    owner: "pxl-node",
    name: "queue",
    default_branch: "main",
    label: "Queue",
    languages: ["TypeScript"],
    last_commit: "refactor: simplify queue drain logic",
    last_commit_at: hoursAgo(8),
    status: "active",
  },
  {
    id: REPO_PXL_GPU,
    project_id: PROJ_PXL_GPU,
    project_name: "pxl-gpu-runtime",
    workspace_id: WS_SIDE,
    url: "git@github.com:pxl-node/gpu-runtime.git",
    owner: "pxl-node",
    name: "gpu-runtime",
    default_branch: "main",
    label: "Runtime",
    languages: ["Rust", "CUDA"],
    last_commit: "feat: add Metal backend for M-series GPU support",
    last_commit_at: hoursAgo(3),
    status: "active",
  },
  {
    id: REPO_PXL_SHADERS,
    project_id: PROJ_PXL_GPU,
    project_name: "pxl-gpu-runtime",
    workspace_id: WS_SIDE,
    url: "git@github.com:pxl-node/shaders.git",
    owner: "pxl-node",
    name: "shaders",
    default_branch: "develop",
    label: "Shaders",
    languages: ["CUDA", "TOML"],
    last_commit: "fix: shader compilation on AMD GPUs",
    last_commit_at: hoursAgo(12),
    status: "active",
  },
  {
    id: REPO_PXL_API,
    project_id: PROJ_PXL_API,
    project_name: "pxl-api",
    workspace_id: WS_SIDE,
    url: "git@github.com:pxl-node/api.git",
    owner: "pxl-node",
    name: "api",
    default_branch: "main",
    label: "API",
    languages: ["TypeScript", "SQL"],
    last_commit: "fix: handle timeout on long-running render jobs",
    last_commit_at: hoursAgo(6),
    status: "active",
  },
];

// ═══════════════════════════════════════════════════════════════════════════
// TASKS
// ═══════════════════════════════════════════════════════════════════════════

export const MOCK_TASKS: (Task & { workspace_id: string })[] = [
  // ── Baarazify tasks ──────────────────────────────────────────────────
  {
    id: "tsk_a001",
    workspace_id: WS_ACME,
    project_id: PROJ_ACME_FE,
    title: "Implement OAuth2 flow with PKCE",
    description:
      "Add OAuth2 authorization code flow with PKCE for the recruitment dashboard. Must support Google and GitHub providers.",
    status: "running",
    priority: "critical",
    priority_raw: 1,
    tags: ["auth", "security", "frontend"],
    deps: [],
    criteria: [
      "Google OAuth login works end-to-end",
      "GitHub OAuth login works end-to-end",
      "PKCE challenge/verifier generated correctly",
      "Tokens stored securely in httpOnly cookies",
    ],
    execution_target: "claude_code",
    source: "thread",
    cost_usd: 0.34,
    created_at: hoursAgo(6),
    completed_at: null,
  },
  {
    id: "tsk_a002",
    workspace_id: WS_ACME,
    project_id: PROJ_ACME_FE,
    title: "Add CSV export to reports page",
    description:
      "Users should be able to export any report as a CSV file. Include column headers and handle unicode.",
    status: "running",
    priority: "high",
    priority_raw: 3,
    tags: ["reports", "export", "frontend"],
    deps: [],
    criteria: [
      "Export button visible on all report pages",
      "CSV includes column headers matching table columns",
      "Unicode characters preserved in output",
      "Files download with descriptive filename",
    ],
    execution_target: "claude_code",
    source: "thread",
    cost_usd: 0.18,
    created_at: hoursAgo(4),
    completed_at: null,
  },
  {
    id: "tsk_a003",
    workspace_id: WS_ACME,
    project_id: PROJ_ACME_FE,
    title: "Fix login timeout on mobile Safari",
    description:
      "Login session expires after 30 seconds on mobile Safari due to cookie SameSite attribute issue.",
    status: "done",
    priority: "critical",
    priority_raw: 1,
    tags: ["bug", "auth", "mobile"],
    deps: [],
    criteria: [
      "Login persists on mobile Safari for full session duration",
      "SameSite=None; Secure set on auth cookies",
      "Verified on iOS 17+ Safari",
    ],
    execution_target: "claude_code",
    source: "manual",
    cost_usd: 0.12,
    created_at: daysAgo(2),
    completed_at: hoursAgo(18),
  },
  {
    id: "tsk_a004",
    workspace_id: WS_ACME,
    project_id: PROJ_ACME_FE,
    title: "Add rate limiting to public API endpoints",
    description:
      "Implement token-bucket rate limiting on all /api/v1/public/* endpoints. 100 req/min per API key.",
    status: "done",
    priority: "high",
    priority_raw: 3,
    tags: ["api", "security", "performance"],
    deps: [],
    criteria: [
      "Rate limit of 100 req/min per API key enforced",
      "429 response with Retry-After header when exceeded",
      "Rate limit state stored in Redis",
      "Dashboard shows rate limit usage metrics",
    ],
    execution_target: "claude_code",
    source: "sprint",
    cost_usd: 0.22,
    created_at: daysAgo(3),
    completed_at: daysAgo(1),
  },
  {
    id: "tsk_a005",
    workspace_id: WS_ACME,
    project_id: PROJ_ACME_FE,
    title: "Migrate user table to UUID primary keys",
    description:
      "Replace auto-increment integer IDs with UUIDs across the user table and all foreign key references.",
    status: "done",
    priority: "medium",
    priority_raw: 5,
    tags: ["database", "migration", "backend"],
    deps: [],
    criteria: [
      "All user IDs are UUIDs",
      "Foreign key references updated",
      "Migration is reversible",
      "Zero-downtime migration via dual-write pattern",
    ],
    execution_target: "claude_code",
    source: "sprint",
    cost_usd: 0.38,
    created_at: daysAgo(5),
    completed_at: daysAgo(2),
  },
  {
    id: "tsk_a006",
    workspace_id: WS_ACME,
    project_id: PROJ_ACME_FE,
    title: "Build role-based access control UI",
    description:
      "Create admin UI for managing roles and permissions. Must support custom roles beyond the default admin/member/viewer.",
    status: "done",
    priority: "high",
    priority_raw: 3,
    tags: ["auth", "admin", "frontend"],
    deps: ["tsk_a001"],
    criteria: [
      "Role list page with create/edit/delete",
      "Permission matrix UI with toggles",
      "Assign roles to users from user detail page",
      "Changes reflected immediately without page reload",
    ],
    execution_target: "claude_code",
    source: "sprint",
    cost_usd: 0.28,
    created_at: daysAgo(4),
    completed_at: daysAgo(1),
  },
  {
    id: "tsk_a007",
    workspace_id: WS_ACME,
    project_id: PROJ_ACME_FE,
    title: "Set up webhook delivery system",
    description:
      "Build reliable webhook delivery with exponential backoff retries and delivery logs.",
    status: "pending",
    priority: "medium",
    priority_raw: 5,
    tags: ["api", "webhooks", "backend"],
    deps: ["tsk_a004"],
    criteria: [
      "Webhook registration endpoint with URL validation",
      "Delivery with 3 retries and exponential backoff",
      "Delivery log accessible via API",
      "HMAC signature on all payloads",
    ],
    execution_target: "claude_code",
    source: "thread",
    cost_usd: undefined,
    created_at: daysAgo(1),
    completed_at: null,
  },
  {
    id: "tsk_a008",
    workspace_id: WS_ACME,
    project_id: PROJ_ACME_FE,
    title: "Add dark mode toggle to settings",
    description:
      "Implement theme switching with system preference detection and manual override.",
    status: "done",
    priority: "low",
    priority_raw: 7,
    tags: ["ui", "settings", "frontend"],
    deps: [],
    criteria: [
      "Toggle in settings page",
      "Respects system preference by default",
      "Persists user choice in localStorage",
      "Smooth transition animation",
    ],
    execution_target: "claude_code",
    source: "manual",
    cost_usd: 0.08,
    created_at: daysAgo(6),
    completed_at: daysAgo(3),
  },
  {
    id: "tsk_a009",
    workspace_id: WS_ACME,
    project_id: PROJ_ACME_FE,
    title: "Fix N+1 query in billing endpoint",
    description:
      "The /api/v1/billing/invoices endpoint makes N+1 queries for line items. Use eager loading.",
    status: "failed",
    priority: "high",
    priority_raw: 3,
    tags: ["bug", "performance", "backend"],
    deps: [],
    criteria: [
      "Single query for invoices with line items",
      "Response time under 200ms for 100 invoices",
    ],
    execution_target: "claude_code",
    source: "manual",
    cost_usd: 0.15,
    error_message:
      "Test suite failed: expected 1 query but got 3. The eager loading join produces duplicate rows when invoices have multiple line items.",
    created_at: daysAgo(1),
    completed_at: null,
  },
  {
    id: "tsk_a010",
    workspace_id: WS_ACME,
    project_id: PROJ_ACME_FE,
    title: "Implement real-time notification bell",
    description:
      "Add a notification dropdown in the top nav that shows real-time updates via WebSocket.",
    status: "pending",
    priority: "medium",
    priority_raw: 5,
    tags: ["ui", "websocket", "frontend"],
    deps: ["tsk_a007"],
    criteria: [
      "Bell icon with unread count badge",
      "Dropdown shows last 20 notifications",
      "Mark as read on click",
      "Real-time updates via WebSocket",
    ],
    execution_target: "claude_code",
    source: "thread",
    cost_usd: undefined,
    created_at: hoursAgo(8),
    completed_at: null,
  },

  // ── ODX tasks ──────────────────────────────────────────────────────
  {
    id: "tsk_m001",
    workspace_id: WS_MYAPP,
    project_id: PROJ_MYAPP_WEB,
    title: "Build onboarding wizard with 3 steps",
    description:
      "Create a multi-step onboarding flow: profile setup, workspace creation, and invite teammates.",
    status: "running",
    priority: "high",
    priority_raw: 3,
    tags: ["onboarding", "ui", "frontend"],
    deps: [],
    criteria: [
      "Step 1: Profile name and avatar upload",
      "Step 2: Create first workspace with name and description",
      "Step 3: Invite teammates via email",
      "Progress bar showing current step",
      "Can skip optional steps",
    ],
    execution_target: "claude_code",
    source: "sprint",
    cost_usd: 0.27,
    created_at: hoursAgo(3),
    completed_at: null,
  },
  {
    id: "tsk_m002",
    workspace_id: WS_MYAPP,
    project_id: PROJ_MYAPP_WEB,
    title: "Implement search API with full-text indexing",
    description:
      "Add Tantivy-based full-text search across tasks, messages, and documents.",
    status: "done",
    priority: "high",
    priority_raw: 3,
    tags: ["search", "api", "rust"],
    deps: [],
    criteria: [
      "Search endpoint returns results in under 50ms",
      "Supports fuzzy matching and phrase queries",
      "Results ranked by relevance",
      "Index rebuilt on document changes",
    ],
    execution_target: "codex",
    source: "sprint",
    cost_usd: 0.42,
    created_at: daysAgo(4),
    completed_at: daysAgo(1),
  },
  {
    id: "tsk_m003",
    workspace_id: WS_MYAPP,
    project_id: PROJ_MYAPP_WEB,
    title: "Add keyboard shortcuts for power users",
    description:
      "Implement global keyboard shortcuts: Cmd+K for command palette, Cmd+/ for help, arrow keys for navigation.",
    status: "done",
    priority: "medium",
    priority_raw: 5,
    tags: ["ux", "keyboard", "frontend"],
    deps: [],
    criteria: [
      "Cmd+K opens command palette",
      "Cmd+/ shows keyboard shortcut overlay",
      "Arrow keys navigate task lists",
      "Esc closes any open modal/dropdown",
    ],
    execution_target: "claude_code",
    source: "manual",
    cost_usd: 0.14,
    created_at: daysAgo(3),
    completed_at: daysAgo(2),
  },
  {
    id: "tsk_m004",
    workspace_id: WS_MYAPP,
    project_id: PROJ_MYAPP_WEB,
    title: "Fix hydration mismatch on dashboard page",
    description:
      "Next.js hydration error when rendering relative timestamps. Server and client produce different strings.",
    status: "done",
    priority: "high",
    priority_raw: 3,
    tags: ["bug", "nextjs", "frontend"],
    deps: [],
    criteria: [
      "No hydration warnings in console",
      "Relative timestamps render consistently",
      "Use suppressHydrationWarning only as last resort",
    ],
    execution_target: "claude_code",
    source: "manual",
    cost_usd: 0.06,
    created_at: daysAgo(2),
    completed_at: daysAgo(1),
  },
  {
    id: "tsk_m005",
    workspace_id: WS_MYAPP,
    project_id: PROJ_MYAPP_WEB,
    title: "Add WebSocket support for live task updates",
    description:
      "Implement WebSocket server in Rust for pushing task status changes to connected clients.",
    status: "blocked",
    priority: "high",
    priority_raw: 3,
    tags: ["websocket", "real-time", "rust"],
    deps: ["tsk_m002"],
    criteria: [
      "WebSocket endpoint at /ws/tasks",
      "Broadcasts task status changes to subscribed clients",
      "Handles reconnection gracefully",
      "Max 10k concurrent connections",
    ],
    execution_target: "codex",
    source: "sprint",
    cost_usd: undefined,
    created_at: daysAgo(1),
    completed_at: null,
  },
  {
    id: "tsk_m006",
    workspace_id: WS_MYAPP,
    project_id: PROJ_MYAPP_WEB,
    title: "Implement drag-and-drop kanban board",
    description:
      "Build a kanban board view for tasks with drag-and-drop between columns using dnd-kit.",
    status: "done",
    priority: "medium",
    priority_raw: 5,
    tags: ["ui", "kanban", "frontend"],
    deps: [],
    criteria: [
      "Drag tasks between status columns",
      "Optimistic UI update on drop",
      "Smooth drag animation",
      "Mobile touch support",
    ],
    execution_target: "claude_code",
    source: "manual",
    cost_usd: 0.19,
    created_at: daysAgo(5),
    completed_at: daysAgo(3),
  },
  {
    id: "tsk_m007",
    workspace_id: WS_MYAPP,
    project_id: PROJ_MYAPP_WEB,
    title: "Create analytics dashboard with charts",
    description:
      "Build analytics page showing task completion rate, velocity, and cost trends using Recharts.",
    status: "pending",
    priority: "medium",
    priority_raw: 5,
    tags: ["analytics", "charts", "frontend"],
    deps: ["tsk_m001"],
    criteria: [
      "Task completion rate line chart (last 30 days)",
      "Sprint velocity bar chart",
      "Cost trend area chart",
      "Date range picker",
    ],
    execution_target: "claude_code",
    source: "thread",
    cost_usd: undefined,
    created_at: hoursAgo(5),
    completed_at: null,
  },

  // ── PXL Node tasks ───────────────────────────────────────────────
  {
    id: "tsk_s001",
    workspace_id: WS_SIDE,
    project_id: PROJ_OSS_LIB,
    title: "Implement priority queue for render jobs",
    description:
      "Build a priority-based job queue that schedules render tasks across available GPU workers based on urgency and estimated duration.",
    status: "running",
    priority: "high",
    priority_raw: 3,
    tags: ["scheduler", "queue", "core"],
    deps: [],
    criteria: [
      "Priority queue supports insert, peek, and pop in O(log n)",
      "Jobs with higher priority preempt lower-priority queued jobs",
      "Handle job cancellation and re-prioritization",
      "Zero runtime overhead for queue operations",
    ],
    execution_target: "claude_code",
    source: "manual",
    cost_usd: 0.21,
    created_at: hoursAgo(2),
    completed_at: null,
  },
  {
    id: "tsk_s002",
    workspace_id: WS_SIDE,
    project_id: PROJ_OSS_LIB,
    title: "Write comprehensive README with scheduler examples",
    description:
      "Create README.md with installation, quick start, API reference for the job scheduler, and configuration guide.",
    status: "done",
    priority: "medium",
    priority_raw: 5,
    tags: ["docs", "readme"],
    deps: [],
    criteria: [
      "Installation instructions for npm, yarn, pnpm",
      "Quick start example in under 10 lines",
      "Full API reference for scheduler endpoints",
      "Configuration guide for worker pools",
    ],
    execution_target: "claude_code",
    source: "manual",
    cost_usd: 0.09,
    created_at: daysAgo(3),
    completed_at: daysAgo(2),
  },
  {
    id: "tsk_s003",
    workspace_id: WS_SIDE,
    project_id: PROJ_OSS_LIB,
    title: "Set up CI pipeline with GitHub Actions",
    description:
      "Configure GitHub Actions for lint, test, build, and publish on tag for pxl-scheduler.",
    status: "done",
    priority: "medium",
    priority_raw: 5,
    tags: ["ci", "devops"],
    deps: [],
    criteria: [
      "Runs on push to main and PRs",
      "Lint, test, build stages",
      "Auto-publish on version tag",
      "Test coverage report uploaded",
    ],
    execution_target: "claude_code",
    source: "manual",
    cost_usd: 0.11,
    created_at: daysAgo(4),
    completed_at: daysAgo(3),
  },
  {
    id: "tsk_s004",
    workspace_id: WS_SIDE,
    project_id: PROJ_OSS_LIB,
    title: "Fix memory leak in recursive job dependency resolution",
    description:
      "Deeply nested job dependency chains cause stack overflow. Need to convert recursive resolution to iterative.",
    status: "failed",
    priority: "critical",
    priority_raw: 1,
    tags: ["bug", "performance", "core"],
    deps: [],
    criteria: [
      "Resolve job dependency chains nested 1000+ levels deep",
      "No stack overflow errors",
      "Performance within 2x of non-recursive version",
    ],
    execution_target: "claude_code",
    source: "manual",
    cost_usd: 0.07,
    error_message:
      "Iterative approach passes depth test but fails on circular dependency detection. Need to add a visited-set check.",
    created_at: hoursAgo(10),
    completed_at: null,
  },
  {
    id: "tsk_s005",
    workspace_id: WS_SIDE,
    project_id: PROJ_OSS_LIB,
    title: "Add custom error message support for scheduler errors",
    description:
      "Allow users to provide custom error messages for scheduler failures and job timeouts.",
    status: "pending",
    priority: "low",
    priority_raw: 7,
    tags: ["api", "errors", "core"],
    deps: ["tsk_s001"],
    criteria: [
      "Custom message per error type: scheduler.timeout('Job exceeded limit')",
      "Custom message per job via scheduler options",
      "Default messages remain when custom not provided",
    ],
    execution_target: "claude_code",
    source: "manual",
    cost_usd: undefined,
    created_at: daysAgo(1),
    completed_at: null,
  },

  // ── PXL GPU Runtime tasks ──────────────────────────────────────────
  {
    id: "tsk_px01",
    workspace_id: WS_SIDE,
    project_id: PROJ_PXL_GPU,
    title: "Add Metal backend for M-series GPU support",
    description:
      "Implement a Metal compute backend to support Apple Silicon GPUs for shader compilation and rendering.",
    status: "running",
    priority: "high",
    priority_raw: 3,
    tags: ["gpu", "metal", "backend"],
    deps: [],
    criteria: [
      "Metal backend initializes on M1/M2/M3 GPUs",
      "Shader compilation produces valid Metal IR",
      "Benchmark within 15% of CUDA on equivalent workloads",
      "Fallback to CPU compute if Metal unavailable",
    ],
    execution_target: "claude_code",
    source: "manual",
    cost_usd: 0.28,
    created_at: hoursAgo(4),
    completed_at: null,
  },
  {
    id: "tsk_px02",
    workspace_id: WS_SIDE,
    project_id: PROJ_PXL_GPU,
    title: "Implement shader hot-reload for development",
    description:
      "Watch shader source files and recompile on change, pushing updated pipelines to running render sessions.",
    status: "pending",
    priority: "medium",
    priority_raw: 5,
    tags: ["dx", "shaders", "tooling"],
    deps: ["tsk_px01"],
    criteria: [
      "File watcher detects .glsl/.metal/.wgsl changes",
      "Recompile completes in under 200ms",
      "Running render sessions update without restart",
    ],
    execution_target: "claude_code",
    source: "manual",
    cost_usd: undefined,
    created_at: hoursAgo(3),
    completed_at: null,
  },

  // ── PXL API tasks ──────────────────────────────────────────────────
  {
    id: "tsk_px03",
    workspace_id: WS_SIDE,
    project_id: PROJ_PXL_API,
    title: "Handle timeout on long-running render jobs",
    description:
      "Add configurable timeout handling for render jobs that exceed expected duration, with graceful cancellation and partial result retrieval.",
    status: "done",
    priority: "high",
    priority_raw: 3,
    tags: ["api", "timeout", "reliability"],
    deps: [],
    criteria: [
      "Configurable timeout per job type",
      "Graceful cancellation sends SIGTERM before SIGKILL",
      "Partial results saved and retrievable via API",
    ],
    execution_target: "claude_code",
    source: "manual",
    cost_usd: 0.12,
    created_at: daysAgo(2),
    completed_at: hoursAgo(6),
  },
];

// ═══════════════════════════════════════════════════════════════════════════
// SPRINTS
// ═══════════════════════════════════════════════════════════════════════════

export const MOCK_SPRINTS: SprintWithTasks[] = [
  {
    id: SPRINT_AUTH,
    workspace_id: WS_ACME,
    project_id: PROJ_ACME_FE,
    name: "Auth System v1",
    goal: "Ship complete authentication flow with OAuth2, RBAC, and session management",
    status: "active",
    start_date: daysAgo(10),
    end_date: dateStr(-4), // 4 days from now
    created_at: daysAgo(12),
    updated_at: hoursAgo(2),
    task_count: 10,
    tasks: [
      {
        id: "tsk_a001",
        title: "Implement OAuth2 flow with PKCE",
        status: "running",
        priority: "critical",
      },
      {
        id: "tsk_a003",
        title: "Fix login timeout on mobile Safari",
        status: "done",
        priority: "critical",
      },
      {
        id: "tsk_a006",
        title: "Build role-based access control UI",
        status: "done",
        priority: "high",
      },
      {
        id: "tsk_a008",
        title: "Add dark mode toggle to settings",
        status: "done",
        priority: "low",
      },
      {
        id: "tsk_a010",
        title: "Implement real-time notification bell",
        status: "pending",
        priority: "medium",
      },
      {
        id: "spr_t01",
        title: "Add session refresh endpoint",
        status: "done",
        priority: "high",
      },
      {
        id: "spr_t02",
        title: "Write auth integration tests",
        status: "done",
        priority: "medium",
      },
      {
        id: "spr_t03",
        title: "Add password reset flow",
        status: "done",
        priority: "high",
      },
      {
        id: "spr_t04",
        title: "Implement MFA with TOTP",
        status: "done",
        priority: "medium",
      },
      {
        id: "spr_t05",
        title: "Create auth documentation",
        status: "pending",
        priority: "low",
      },
    ],
  },
  {
    id: SPRINT_API,
    workspace_id: WS_ACME,
    project_id: PROJ_ACME_FE,
    name: "API Endpoints v2",
    goal: "Complete v2 API with rate limiting, search, and webhook support",
    status: "completed",
    start_date: daysAgo(21),
    end_date: daysAgo(7),
    created_at: daysAgo(23),
    updated_at: daysAgo(7),
    task_count: 12,
    tasks: [
      {
        id: "tsk_a004",
        title: "Add rate limiting to public API endpoints",
        status: "done",
        priority: "high",
      },
      {
        id: "tsk_a005",
        title: "Migrate user table to UUID primary keys",
        status: "done",
        priority: "medium",
      },
      {
        id: "spr_t06",
        title: "Add pagination to list endpoints",
        status: "done",
        priority: "medium",
      },
      {
        id: "spr_t07",
        title: "Implement API key rotation",
        status: "done",
        priority: "high",
      },
      {
        id: "spr_t08",
        title: "Add request/response logging",
        status: "done",
        priority: "medium",
      },
      {
        id: "spr_t09",
        title: "Write OpenAPI spec for v2",
        status: "done",
        priority: "medium",
      },
      {
        id: "spr_t10",
        title: "Add CORS configuration",
        status: "done",
        priority: "low",
      },
      {
        id: "spr_t11",
        title: "Implement batch operations endpoint",
        status: "done",
        priority: "high",
      },
      {
        id: "spr_t12",
        title: "Add ETag support for caching",
        status: "done",
        priority: "low",
      },
      {
        id: "spr_t13",
        title: "Set up API monitoring alerts",
        status: "done",
        priority: "medium",
      },
      {
        id: "spr_t14",
        title: "Write API migration guide",
        status: "done",
        priority: "medium",
      },
      {
        id: "spr_t15",
        title: "Performance test all v2 endpoints",
        status: "done",
        priority: "high",
      },
    ],
  },
  {
    id: SPRINT_W12,
    workspace_id: WS_MYAPP,
    project_id: PROJ_MYAPP_WEB,
    name: "Week 12 Deliverables",
    goal: "Onboarding, search, and analytics features for beta launch",
    status: "planning",
    start_date: dateStr(-2), // starts in 2 days
    end_date: dateStr(-9), // ends in 9 days
    created_at: hoursAgo(6),
    updated_at: hoursAgo(2),
    task_count: 5,
    tasks: [
      {
        id: "tsk_m001",
        title: "Build onboarding wizard with 3 steps",
        status: "running",
        priority: "high",
      },
      {
        id: "tsk_m005",
        title: "Add WebSocket support for live task updates",
        status: "blocked",
        priority: "high",
      },
      {
        id: "tsk_m007",
        title: "Create analytics dashboard with charts",
        status: "pending",
        priority: "medium",
      },
      {
        id: "spr_t16",
        title: "Add email verification flow",
        status: "pending",
        priority: "high",
      },
      {
        id: "spr_t17",
        title: "Write beta launch checklist",
        status: "pending",
        priority: "medium",
      },
    ],
  },
];

// ═══════════════════════════════════════════════════════════════════════════
// THREADS (extended with type info)
// ═══════════════════════════════════════════════════════════════════════════

export const MOCK_THREADS: ExtendedThread[] = [
  {
    id: THREAD_Q1,
    workspaceId: WS_ACME,
    projectId: PROJ_ACME_FE,
    title: "Baarazify Q1 Review",
    status: "active",
    type: "meeting_notes",
    createdAt: daysAgo(3),
    updatedAt: hoursAgo(8),
    messageCount: 8,
    lastMessagePreview:
      "Extracted 4 action items from the Q1 review meeting...",
  },
  {
    id: THREAD_NOTIF,
    workspaceId: WS_ACME,
    projectId: PROJ_ACME_FE,
    title: "Notification System Design",
    status: "active",
    type: "brainstorm",
    createdAt: daysAgo(2),
    updatedAt: hoursAgo(4),
    messageCount: 12,
    lastMessagePreview: "I've drafted 3 tasks for the notification system...",
  },
  {
    id: THREAD_OAUTH,
    workspaceId: WS_ACME,
    projectId: PROJ_ACME_FE,
    title: "OAuth Implementation Plan",
    status: "active",
    type: "planning",
    createdAt: daysAgo(5),
    updatedAt: daysAgo(1),
    messageCount: 6,
    lastMessagePreview: "The PKCE flow is the recommended approach for SPAs...",
  },
  {
    id: THREAD_LOGIN,
    workspaceId: WS_ACME,
    projectId: PROJ_ACME_FE,
    title: "Login Bug Investigation",
    status: "active",
    type: "debug",
    createdAt: daysAgo(2),
    updatedAt: daysAgo(1),
    messageCount: 10,
    lastMessagePreview:
      "Root cause: SameSite cookie attribute not set for cross-origin...",
  },
  {
    id: THREAD_CSV,
    workspaceId: WS_MYAPP,
    projectId: PROJ_MYAPP_WEB,
    title: "CSV Export Requirements",
    status: "active",
    type: "meeting_notes",
    createdAt: daysAgo(1),
    updatedAt: hoursAgo(3),
    messageCount: 5,
    lastMessagePreview:
      "Client needs CSV export for reports, invoices, and user lists...",
  },
  {
    id: THREAD_ARCH,
    workspaceId: WS_MYAPP,
    projectId: PROJ_MYAPP_WEB,
    title: "Architecture Discussion",
    status: "active",
    type: "freeform",
    createdAt: daysAgo(4),
    updatedAt: daysAgo(2),
    messageCount: 15,
    lastMessagePreview:
      "Agreed on event-sourcing for the task system with CQRS...",
  },
];

// ═══════════════════════════════════════════════════════════════════════════
// MESSAGES
// ═══════════════════════════════════════════════════════════════════════════

const taskProposalNotification: TaskProposal = {
  type: "task_proposal",
  summary:
    "Based on the notification system discussion, here are the proposed tasks:",
  tasks: [
    {
      title: "Implement real-time notification bell",
      description:
        "Add a notification dropdown in the top nav that shows real-time updates via WebSocket.",
      acceptance_criteria: [
        "Bell icon with unread count badge",
        "Dropdown shows last 20 notifications",
        "Mark as read on click",
        "Real-time updates via WebSocket",
      ],
      depends_on: ["Set up webhook delivery system"],
      complexity: "large",
      cost_estimate_usd: 0.42,
    },
    {
      title: "Set up webhook delivery system",
      description:
        "Build reliable webhook delivery with exponential backoff retries and delivery logs.",
      acceptance_criteria: [
        "Webhook registration endpoint with URL validation",
        "Delivery with 3 retries and exponential backoff",
        "HMAC signature on all payloads",
      ],
      depends_on: [],
      complexity: "large",
      cost_estimate_usd: 0.38,
    },
    {
      title: "Add email notification preferences",
      description:
        "Let users configure which events trigger email notifications.",
      acceptance_criteria: [
        "Settings page with notification toggles",
        "Per-event-type email opt-in/out",
        "Daily digest option",
      ],
      depends_on: ["Set up webhook delivery system"],
      complexity: "medium",
      cost_estimate_usd: 0.15,
    },
  ],
  open_questions: [
    "Should webhook delivery share the same event bus as in-app notifications?",
    "What is the retention period for notification history?",
  ],
  projectId: PROJ_ACME_FE,
  priority: 5,
};

const requirementSummaryQ1: RequirementSummary = {
  type: "requirement_summary",
  title: "Q1 Review Requirements",
  source: "Q1 review meeting notes",
  requirements: [
    {
      id: 1,
      text: "OAuth2 flow with PKCE for recruitment dashboard (Google + GitHub)",
      priority: "critical",
    },
    {
      id: 2,
      text: "CSV export on all report pages with Unicode support",
      priority: "high",
    },
    {
      id: 3,
      text: "Fix mobile Safari login timeout before Friday demo",
      priority: "critical",
    },
    { id: 4, text: "Plan webhook delivery system for Q2", priority: "medium" },
    {
      id: 5,
      text: "Expand rate limiting monitoring dashboard",
      priority: "low",
    },
  ],
};

const decisionLogArch: DecisionLog = {
  type: "decision_log",
  title: "Architecture Decisions",
  decisions: [
    {
      id: 1,
      decision: "Use event-sourcing with CQRS for the task management system",
      rationale:
        "Full audit trail, time-travel debugging, natural fit for real-time features",
    },
    {
      id: 2,
      decision: "PostgreSQL for event store, Redis for hot read models",
      rationale:
        "Append-only events table in Postgres, materialized views in Redis for kanban/dashboard",
    },
    {
      id: 3,
      decision:
        "Redis Streams as the event bus for projections and notifications",
      rationale: "Lightweight, built-in consumer groups, already in our stack",
    },
  ],
};

export const MOCK_MESSAGES: Message[] = [
  // ── Thread: Baarazify Q1 Review ───────────────────────────────────
  {
    id: "msg_q1_01",
    threadId: THREAD_Q1,
    role: "user",
    content: `Here are my notes from the Q1 review meeting:

- Auth system is behind schedule, need to prioritize OAuth2 flow
- Client wants CSV export on ALL report pages, not just the summary
- Mobile Safari login bug is a blocker for the sales demo on Friday
- Rate limiting shipped successfully, client is happy
- Need to plan webhook system for Q2
- Dark mode was a nice-to-have that got done early, client appreciated it`,
    createdAt: daysAgo(3),
  },
  {
    id: "msg_q1_02",
    threadId: THREAD_Q1,
    role: "assistant",
    content: `I've analyzed your Q1 review notes. Here's what I extracted:

**Action Items:**
1. **Critical**: OAuth2 flow (tsk_a001) needs to be prioritized — currently running
2. **Critical**: Mobile Safari login bug (tsk_a003) must be fixed before Friday's demo
3. **High**: CSV export scope expanded to all report pages, not just summary
4. **Planning**: Webhook system should be scoped for Q2

**Positive Signals:**
- Rate limiting (tsk_a004) shipped and client is satisfied
- Dark mode (tsk_a008) delivered ahead of schedule

**Risks:**
- Auth system timeline is tight with 4 days remaining in the sprint
- OAuth2 depends on PKCE implementation which adds complexity

Should I create tasks for the Q2 webhook planning and update the CSV export task scope?`,
    createdAt: daysAgo(3),
  },
  {
    id: "msg_q1_02b",
    threadId: THREAD_Q1,
    role: "assistant",
    content: JSON.stringify(requirementSummaryQ1),
    messageType: "requirement_summary",
    createdAt: daysAgo(3),
  },
  {
    id: "msg_q1_03",
    threadId: THREAD_Q1,
    role: "user",
    content:
      "Yes, update the CSV task and create a webhook planning task. Also mark the login bug as critical priority.",
    createdAt: daysAgo(3),
  },
  {
    id: "msg_q1_04",
    threadId: THREAD_Q1,
    role: "assistant",
    content: `Done! Here's what I updated:

- **tsk_a002** (CSV export): Updated description to cover all report pages, not just summary
- **tsk_a003** (Login bug): Priority raised to critical
- **tsk_a007** (Webhook delivery): Created as pending, medium priority, blocked by rate limiting

The Auth System v1 sprint now shows 7/10 tasks complete. The two critical items (OAuth2 and login bug) are the main blockers for the Friday demo.`,
    createdAt: daysAgo(3),
  },

  // ── Thread: Notification System Design ────────────────────────────
  {
    id: "msg_notif_01",
    threadId: THREAD_NOTIF,
    role: "user",
    content:
      "I want to build a notification system for Baarazify. Users should get real-time notifications in the app, and optionally via email. We also need webhooks for their API consumers.",
    createdAt: daysAgo(2),
  },
  {
    id: "msg_notif_02",
    threadId: THREAD_NOTIF,
    role: "assistant",
    content: `Great idea. Let me think through the architecture:

**Notification Channels:**
1. **In-app** — WebSocket-powered bell icon with dropdown
2. **Email** — Configurable per-event-type with daily digest option
3. **Webhooks** — For API consumers, with reliable delivery

**Architecture:**
- Event bus (Redis Streams or NATS) as the backbone
- Notification service subscribes to events and fans out to channels
- Webhook delivery with exponential backoff and delivery logs
- User preferences stored per-channel

**Key Decisions:**
- Should webhooks share the same event bus as in-app notifications?
- Do we need a notification center page, or just the bell dropdown?
- What's the retention period for notification history?

Let me propose some tasks based on this.`,
    createdAt: daysAgo(2),
  },
  {
    id: "msg_notif_03",
    threadId: THREAD_NOTIF,
    role: "assistant",
    content: JSON.stringify(taskProposalNotification),
    messageType: "task_proposal",
    createdAt: daysAgo(2),
  },
  {
    id: "msg_notif_04",
    threadId: THREAD_NOTIF,
    role: "user",
    content:
      "Looks good. Let's go with just the bell dropdown for now, skip the full notification center. Approve the first two tasks, skip the email one for now.",
    createdAt: daysAgo(2),
  },
  {
    id: "msg_notif_05",
    threadId: THREAD_NOTIF,
    role: "assistant",
    content: `Created the following tasks:

- **tsk_a007**: Set up webhook delivery system (pending, medium priority)
- **tsk_a010**: Implement real-time notification bell (pending, medium priority, blocked by tsk_a007)

The webhook system needs to be built first since the notification bell depends on it for the delivery infrastructure. I've parked the email notification task for later.`,
    createdAt: daysAgo(2),
  },

  // ── Thread: OAuth Implementation Plan ─────────────────────────────
  {
    id: "msg_oauth_01",
    threadId: THREAD_OAUTH,
    role: "user",
    content:
      "We need to implement OAuth2 for the recruitment dashboard. Requirements: Google and GitHub providers, secure token storage, and it needs to work with our existing session system.",
    createdAt: daysAgo(5),
  },
  {
    id: "msg_oauth_02",
    threadId: THREAD_OAUTH,
    role: "assistant",
    content: `For a Single Page Application like the recruitment dashboard, the recommended approach is **OAuth2 Authorization Code flow with PKCE** (Proof Key for Code Exchange). Here's the plan:

**Flow:**
1. Frontend generates code_verifier and code_challenge
2. Redirect to provider's /authorize with code_challenge
3. Provider redirects back with authorization code
4. Backend exchanges code + code_verifier for tokens
5. Backend sets httpOnly cookie with session token

**Why PKCE:**
- No client secret needed in the frontend
- Prevents authorization code interception attacks
- Recommended by OAuth 2.1 spec for all clients

**Provider Setup:**
- Google: OAuth 2.0 client ID via Google Cloud Console
- GitHub: OAuth App via GitHub Developer Settings

**Token Storage:**
- Access token: httpOnly, Secure, SameSite=Lax cookie
- Refresh token: httpOnly, Secure, SameSite=Strict cookie
- No tokens in localStorage (XSS risk)

Shall I create the implementation task?`,
    createdAt: daysAgo(5),
  },
  {
    id: "msg_oauth_03",
    threadId: THREAD_OAUTH,
    role: "user",
    content: "Yes, create it as critical priority. This blocks the RBAC work.",
    createdAt: daysAgo(5),
  },
  {
    id: "msg_oauth_04",
    threadId: THREAD_OAUTH,
    role: "assistant",
    content: `Created **tsk_a001**: "Implement OAuth2 flow with PKCE" with critical priority. I've added it to the Auth System v1 sprint and set tsk_a006 (RBAC UI) as a dependent task.

The task includes acceptance criteria for both Google and GitHub providers, PKCE verification, and secure cookie-based token storage.`,
    createdAt: daysAgo(5),
  },

  // ── Thread: Login Bug Investigation ───────────────────────────────
  {
    id: "msg_login_01",
    threadId: THREAD_LOGIN,
    role: "user",
    content:
      "Users are reporting that the login session expires almost immediately on mobile Safari. Works fine on Chrome and Firefox. Can you investigate?",
    createdAt: daysAgo(2),
  },
  {
    id: "msg_login_02",
    threadId: THREAD_LOGIN,
    role: "assistant",
    content: `I've investigated the issue. Here's what I found:

**Root Cause:** Safari's Intelligent Tracking Prevention (ITP) is treating our auth cookies as third-party cookies because the \`SameSite\` attribute is not explicitly set.

**Details:**
- Our auth cookie is set without \`SameSite\` attribute
- Safari defaults to \`SameSite=Strict\` when not specified (unlike Chrome which defaults to \`Lax\`)
- The OAuth redirect flow crosses origins, so Safari blocks the cookie
- This causes the session to appear expired immediately after login

**Fix:**
\`\`\`
Set-Cookie: session=...; HttpOnly; Secure; SameSite=None; Path=/
\`\`\`

**Important:** \`SameSite=None\` requires \`Secure\` flag, which means HTTPS only. This is already the case in production but needs to be ensured in staging.

Should I create a task to fix this?`,
    createdAt: daysAgo(2),
  },
  {
    id: "msg_login_03",
    threadId: THREAD_LOGIN,
    role: "user",
    content: "Yes, and make it critical. We have a client demo on Friday.",
    createdAt: daysAgo(2),
  },
  {
    id: "msg_login_04",
    threadId: THREAD_LOGIN,
    role: "assistant",
    content: `Created **tsk_a003**: "Fix login timeout on mobile Safari" with critical priority. I've started execution immediately given the Friday deadline.

The fix involves setting \`SameSite=None; Secure\` on the auth cookie in the baarazify-app's session middleware. I'll also add a verification step for iOS 17+ Safari specifically.`,
    createdAt: daysAgo(2),
  },

  // ── Thread: CSV Export Requirements ───────────────────────────────
  {
    id: "msg_csv_01",
    threadId: THREAD_CSV,
    role: "user",
    content: `Meeting notes from client call:

Client needs CSV export capability:
- Reports page (monthly, quarterly, annual)
- Invoice list with line items
- User directory
- Activity logs

They want column headers to match the table headers exactly. Also need to handle special characters since they have international clients (Japanese, German, etc).

Timeline: needed by end of sprint.`,
    createdAt: daysAgo(1),
  },
  {
    id: "msg_csv_02",
    threadId: THREAD_CSV,
    role: "assistant",
    content: `I've reviewed the requirements. Here's my analysis:

**Scope:** 4 export targets across different data types
**Complexity:** Medium — the main challenges are Unicode handling and matching column headers

**Technical Approach:**
- Use a shared \`exportToCsv(data, columns, filename)\` utility
- BOM (Byte Order Mark) prefix for Excel Unicode compatibility
- Column mapping from table column definitions
- Streaming for large datasets (>10k rows)

**Implementation Plan:**
1. Create shared CSV utility with Unicode support
2. Add export button component (reusable)
3. Wire up to Reports, Invoices, Users, and Activity pages
4. Test with Japanese and German character sets

I've updated **tsk_a002** with the expanded scope covering all 4 export targets. The task is currently running on odx-exchange.`,
    createdAt: daysAgo(1),
  },

  // ── Thread: Architecture Discussion ───────────────────────────────
  {
    id: "msg_arch_01",
    threadId: THREAD_ARCH,
    role: "user",
    content:
      "Let's discuss the architecture for the task system. I'm thinking event-sourcing might be a good fit since we need full audit trails and the ability to replay state.",
    createdAt: daysAgo(4),
  },
  {
    id: "msg_arch_02",
    threadId: THREAD_ARCH,
    role: "assistant",
    content: `Event-sourcing is a great fit for the task system. Here's why:

**Benefits for Task Management:**
- **Full audit trail**: Every state change is an event (TaskCreated, StatusChanged, PriorityUpdated)
- **Time travel**: Can reconstruct task state at any point in time
- **CQRS**: Separate read models optimized for different views (kanban, list, timeline)
- **Event-driven**: Natural fit for real-time notifications and webhooks

**Proposed Event Types:**
- \`TaskCreated\`, \`TaskUpdated\`, \`TaskStatusChanged\`
- \`TaskAssigned\`, \`TaskCommented\`, \`TaskBlocked\`
- \`SprintTaskAdded\`, \`SprintTaskRemoved\`

**Read Models:**
- Kanban view: materialized by status
- List view: materialized with sorting/filtering
- Sprint view: materialized by sprint membership
- Activity feed: direct event projection

**Storage:**
- Event store: append-only PostgreSQL table or EventStoreDB
- Read models: PostgreSQL materialized views or Redis

The main trade-off is increased complexity in the write path, but the benefits for audit and real-time features are significant.`,
    createdAt: daysAgo(4),
  },
  {
    id: "msg_arch_03",
    threadId: THREAD_ARCH,
    role: "user",
    content:
      "I agree. Let's go with PostgreSQL for the event store and Redis for the hot read models. Can you document this decision?",
    createdAt: daysAgo(4),
  },
  {
    id: "msg_arch_04",
    threadId: THREAD_ARCH,
    role: "assistant",
    content: `Documented. Architecture Decision Record:

**ADR-001: Event-Sourced Task System with CQRS**

**Decision:** Implement the task management system using event-sourcing with CQRS pattern.

**Stack:**
- Event Store: PostgreSQL (append-only events table)
- Hot Read Models: Redis (kanban, active sprint, dashboard)
- Cold Read Models: PostgreSQL materialized views (analytics, history)
- Event Bus: Redis Streams (for projections and notifications)

**Rationale:** Full audit trail, time-travel debugging, natural fit for real-time features and webhook delivery.

**Consequences:**
- Write path requires event creation + projection update
- Read models are eventually consistent (acceptable for our use case)
- Need event versioning strategy for schema evolution

This decision is captured and will guide the implementation of tasks like the WebSocket support (tsk_m005) and the analytics dashboard (tsk_m007).`,
    createdAt: daysAgo(4),
  },
  {
    id: "msg_arch_05",
    threadId: THREAD_ARCH,
    role: "assistant",
    content: JSON.stringify(decisionLogArch),
    messageType: "decision_log",
    createdAt: daysAgo(4),
  },
];

// ═══════════════════════════════════════════════════════════════════════════
// ACTIVITY EVENTS
// ═══════════════════════════════════════════════════════════════════════════

export const MOCK_ACTIVITY: ActivityEvent[] = [
  {
    id: "evt_001",
    type: "task_started",
    actor: "fennec",
    timestamp: minutesAgo(12),
    description: 'Started "Implement OAuth2 flow with PKCE" on baarazify-app',
    workspace_id: WS_ACME,
    project_id: PROJ_ACME_FE,
    data: { task_id: "tsk_a001", project_id: PROJ_ACME_FE },
  },
  {
    id: "evt_002",
    type: "task_started",
    actor: "fennec",
    timestamp: minutesAgo(45),
    description: 'Started "Add CSV export to reports page" on baarazify-app',
    workspace_id: WS_ACME,
    project_id: PROJ_ACME_FE,
    data: { task_id: "tsk_a002", project_id: PROJ_ACME_FE },
  },
  {
    id: "evt_003",
    type: "task_completed",
    actor: "fennec",
    timestamp: hoursAgo(1),
    description:
      'Completed "Fix login timeout on mobile Safari" — SameSite cookie fix verified on iOS 17',
    workspace_id: WS_ACME,
    project_id: PROJ_ACME_FE,
    data: { task_id: "tsk_a003", project_id: PROJ_ACME_FE },
  },
  {
    id: "evt_004",
    type: "task_completed",
    actor: "fennec",
    timestamp: hoursAgo(3),
    description:
      'Completed "Add rate limiting to public API endpoints" — 100 req/min per API key',
    workspace_id: WS_ACME,
    project_id: PROJ_ACME_FE,
    data: { task_id: "tsk_a004", project_id: PROJ_ACME_FE },
  },
  {
    id: "evt_005",
    type: "task_failed",
    actor: "fennec",
    timestamp: hoursAgo(2),
    description:
      'Failed "Fix N+1 query in billing endpoint" — eager loading produces duplicate rows',
    workspace_id: WS_ACME,
    project_id: PROJ_ACME_FE,
    data: { task_id: "tsk_a009", project_id: PROJ_ACME_FE },
  },
  {
    id: "evt_006",
    type: "system_event",
    actor: "fennec",
    timestamp: hoursAgo(4),
    description: 'Sprint "API Endpoints v2" completed — all 12 tasks done',
    workspace_id: WS_ACME,
    project_id: PROJ_ACME_FE,
    data: { sprint_id: SPRINT_API },
  },
  {
    id: "evt_007",
    type: "task_started",
    actor: "fennec",
    timestamp: hoursAgo(1),
    description:
      'Started "Build onboarding wizard with 3 steps" on odx-exchange',
    workspace_id: WS_MYAPP,
    project_id: PROJ_MYAPP_WEB,
    data: { task_id: "tsk_m001", project_id: PROJ_MYAPP_WEB },
  },
  {
    id: "evt_008",
    type: "task_completed",
    actor: "fennec",
    timestamp: hoursAgo(5),
    description:
      'Completed "Implement search API with full-text indexing" — Tantivy index operational',
    workspace_id: WS_MYAPP,
    project_id: PROJ_MYAPP_WEB,
    data: { task_id: "tsk_m002", project_id: PROJ_MYAPP_WEB },
  },
  {
    id: "evt_009",
    type: "task_completed",
    actor: "fennec",
    timestamp: hoursAgo(8),
    description:
      'Completed "Add keyboard shortcuts for power users" — Cmd+K, Cmd+/, arrow keys',
    workspace_id: WS_MYAPP,
    project_id: PROJ_MYAPP_WEB,
    data: { task_id: "tsk_m003", project_id: PROJ_MYAPP_WEB },
  },
  {
    id: "evt_010",
    type: "task_completed",
    actor: "fennec",
    timestamp: hoursAgo(12),
    description:
      'Completed "Fix hydration mismatch on dashboard page" — relative timestamps fixed',
    workspace_id: WS_MYAPP,
    project_id: PROJ_MYAPP_WEB,
    data: { task_id: "tsk_m004", project_id: PROJ_MYAPP_WEB },
  },
  {
    id: "evt_011",
    type: "system_event",
    actor: "fennec",
    timestamp: hoursAgo(6),
    description: 'Sprint "Week 12 Deliverables" created with 5 planned tasks',
    workspace_id: WS_MYAPP,
    project_id: PROJ_MYAPP_WEB,
    data: { sprint_id: SPRINT_W12 },
  },
  {
    id: "evt_012",
    type: "task_started",
    actor: "fennec",
    timestamp: minutesAgo(30),
    description:
      'Started "Implement priority queue for render jobs" on pxl-scheduler',
    workspace_id: WS_SIDE,
    project_id: PROJ_OSS_LIB,
    data: { task_id: "tsk_s001", project_id: PROJ_OSS_LIB },
  },
  {
    id: "evt_013",
    type: "task_completed",
    actor: "fennec",
    timestamp: hoursAgo(10),
    description:
      'Completed "Write comprehensive README with scheduler examples" — includes API reference and configuration guide',
    workspace_id: WS_SIDE,
    project_id: PROJ_OSS_LIB,
    data: { task_id: "tsk_s002", project_id: PROJ_OSS_LIB },
  },
  {
    id: "evt_014",
    type: "task_failed",
    actor: "fennec",
    timestamp: hoursAgo(7),
    description:
      'Failed "Fix memory leak in recursive job dependency resolution" — circular dependency detection missing',
    workspace_id: WS_SIDE,
    project_id: PROJ_OSS_LIB,
    data: { task_id: "tsk_s004", project_id: PROJ_OSS_LIB },
  },
  {
    id: "evt_015",
    type: "task_completed",
    actor: "fennec",
    timestamp: hoursAgo(15),
    description:
      'Completed "Set up CI pipeline with GitHub Actions" — lint, test, build, publish configured',
    workspace_id: WS_SIDE,
    project_id: PROJ_OSS_LIB,
    data: { task_id: "tsk_s003", project_id: PROJ_OSS_LIB },
  },
  {
    id: "evt_016",
    type: "system_event",
    actor: "fennec",
    timestamp: hoursAgo(20),
    description: 'Workspace "PXL Node" daily cost: $1.47 (under $5.00 budget)',
    workspace_id: WS_SIDE,
    project_id: PROJ_OSS_LIB,
  },
  {
    id: "evt_017",
    type: "system_event",
    actor: "fennec",
    timestamp: hoursAgo(18),
    description: "Auto-scaled workers for Baarazify: 2 → 3 concurrent agents",
    workspace_id: WS_ACME,
    project_id: PROJ_ACME_FE,
  },
  {
    id: "evt_018",
    type: "task_completed",
    actor: "fennec",
    timestamp: hoursAgo(22),
    description:
      'Completed "Implement drag-and-drop kanban board" — dnd-kit integration with optimistic UI',
    workspace_id: WS_MYAPP,
    project_id: PROJ_MYAPP_WEB,
    data: { task_id: "tsk_m006", project_id: PROJ_MYAPP_WEB },
  },
  // Cost events
  {
    id: "evt_019",
    type: "system_event",
    actor: "fennec",
    timestamp: hoursAgo(1),
    description:
      "Daily cost report: Baarazify spent $4.82 today across 3 active agents",
    workspace_id: WS_ACME,
    project_id: PROJ_ACME_FE,
    data: { category: "cost", cost_usd: 4.82 },
  },
  {
    id: "evt_020",
    type: "system_event",
    actor: "fennec",
    timestamp: hoursAgo(5),
    description:
      "Budget alert: Baarazify at 29% of $500 monthly budget ($147.32 used)",
    workspace_id: WS_ACME,
    project_id: PROJ_ACME_FE,
    data: { category: "cost", cost_usd: 147.32, budget_pct: 29 },
  },
  {
    id: "evt_021",
    type: "system_event",
    actor: "fennec",
    timestamp: hoursAgo(9),
    description: "ODX daily cost: $2.95 — 2 tasks completed, 1 running",
    workspace_id: WS_MYAPP,
    project_id: PROJ_MYAPP_WEB,
    data: { category: "cost", cost_usd: 2.95 },
  },
  // Sprint events
  {
    id: "evt_022",
    type: "system_event",
    actor: "fennec",
    timestamp: hoursAgo(2),
    description:
      'Sprint "Auth System v1" progress: 7/10 tasks done (70%) — 4 days remaining',
    workspace_id: WS_ACME,
    project_id: PROJ_ACME_FE,
    data: { category: "sprint", sprint_id: SPRINT_AUTH, progress_pct: 70 },
  },
  {
    id: "evt_023",
    type: "system_event",
    actor: "fennec",
    timestamp: hoursAgo(6),
    description:
      'Sprint "Week 12 Deliverables" kicked off with 5 planned tasks for beta launch',
    workspace_id: WS_MYAPP,
    project_id: PROJ_MYAPP_WEB,
    data: { category: "sprint", sprint_id: SPRINT_W12 },
  },
  {
    id: "evt_024",
    type: "task_completed",
    actor: "fennec",
    timestamp: daysAgo(1),
    description:
      'Completed "Add session refresh endpoint" — token refresh working for all providers',
    workspace_id: WS_ACME,
    project_id: PROJ_ACME_FE,
    data: { task_id: "spr_t01", sprint_id: SPRINT_AUTH },
  },
  {
    id: "evt_025",
    type: "task_completed",
    actor: "fennec",
    timestamp: daysAgo(1),
    description:
      'Completed "Write auth integration tests" — 94% coverage across auth flows',
    workspace_id: WS_ACME,
    project_id: PROJ_ACME_FE,
    data: { task_id: "spr_t02", sprint_id: SPRINT_AUTH },
  },
  // PXL GPU Runtime activity
  {
    id: "evt_026",
    type: "task_started",
    actor: "fennec",
    timestamp: hoursAgo(4),
    description:
      'Started "Add Metal backend for M-series GPU support" on pxl-gpu-runtime',
    workspace_id: WS_SIDE,
    project_id: PROJ_PXL_GPU,
    data: { task_id: "tsk_px01", project_id: PROJ_PXL_GPU },
  },
  {
    id: "evt_027",
    type: "system_event",
    actor: "fennec",
    timestamp: hoursAgo(5),
    description:
      "GPU runtime benchmarks: Metal backend achieving 87% of CUDA throughput on M3 Max",
    workspace_id: WS_SIDE,
    project_id: PROJ_PXL_GPU,
  },
  // PXL API activity
  {
    id: "evt_028",
    type: "task_completed",
    actor: "fennec",
    timestamp: hoursAgo(6),
    description:
      'Completed "Handle timeout on long-running render jobs" — graceful cancellation with partial result retrieval',
    workspace_id: WS_SIDE,
    project_id: PROJ_PXL_API,
    data: { task_id: "tsk_px03", project_id: PROJ_PXL_API },
  },
];

// ═══════════════════════════════════════════════════════════════════════════
// AGENT RUNS (for currently running tasks)
// ═══════════════════════════════════════════════════════════════════════════

export const MOCK_AGENT_RUNS: AgentRun[] = [
  {
    taskId: "tsk_a001",
    agentName: "claude-opus-worker-1",
    model: "claude-opus-4-6",
    progress: 68,
    currentAction: "Implementing GitHub OAuth callback handler",
    elapsedMs: 342_000, // ~5.7 min
    filesChanged: 7,
  },
  {
    taskId: "tsk_a002",
    agentName: "claude-sonnet-worker-2",
    model: "claude-sonnet-4-5-20250929",
    progress: 41,
    currentAction: "Adding BOM prefix for Unicode CSV compatibility",
    elapsedMs: 187_000, // ~3.1 min
    filesChanged: 3,
  },
  {
    taskId: "tsk_m001",
    agentName: "claude-opus-worker-3",
    model: "claude-opus-4-6",
    progress: 23,
    currentAction: "Building step 2: workspace creation form",
    elapsedMs: 124_000, // ~2.1 min
    filesChanged: 4,
  },
  {
    taskId: "tsk_s001",
    agentName: "claude-sonnet-worker-4",
    model: "claude-sonnet-4-5-20250929",
    progress: 55,
    currentAction: "Implementing priority queue for render job scheduling",
    elapsedMs: 215_000, // ~3.6 min
    filesChanged: 2,
  },
];

// ═══════════════════════════════════════════════════════════════════════════
// COST DATA
// ═══════════════════════════════════════════════════════════════════════════

function generateTimeSeries(
  days: number,
  avgWorker: number,
  avgBrain: number,
  variance: number,
): CostTimeSeriesPoint[] {
  const points: CostTimeSeriesPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const workerJitter = 1 + Math.sin(i * 1.7) * variance;
    const brainJitter = 1 + Math.cos(i * 2.3) * variance;
    const worker = Math.round(avgWorker * workerJitter * 100) / 100;
    const brain = Math.round(avgBrain * brainJitter * 100) / 100;
    points.push({
      date: dateStr(i),
      worker_usd: worker,
      brain_usd: brain,
      total_usd: Math.round((worker + brain) * 100) / 100,
    });
  }
  return points;
}

export const MOCK_COSTS: Record<string, WorkspaceCostData> = {
  [PROJ_ACME_FE]: {
    summary: {
      total_usd: 147.32,
      worker_usd: 98.21,
      brain_usd: 49.11,
      task_count: 42,
    },
    budgetLimit: 500,
    timeSeries: generateTimeSeries(30, 3.2, 1.6, 0.35),
    taskCosts: [
      {
        taskId: "tsk_a001",
        taskTitle: "Implement OAuth2 flow with PKCE",
        cost_usd: 0.34,
        model: "claude-opus-4-6",
      },
      {
        taskId: "tsk_a002",
        taskTitle: "Add CSV export to reports page",
        cost_usd: 0.18,
        model: "claude-sonnet-4-5-20250929",
      },
      {
        taskId: "tsk_a003",
        taskTitle: "Fix login timeout on mobile Safari",
        cost_usd: 0.12,
        model: "claude-opus-4-6",
      },
      {
        taskId: "tsk_a006",
        taskTitle: "Build role-based access control UI",
        cost_usd: 0.28,
        model: "claude-opus-4-6",
      },
      {
        taskId: "tsk_a008",
        taskTitle: "Add dark mode toggle to settings",
        cost_usd: 0.08,
        model: "claude-sonnet-4-5-20250929",
      },
      {
        taskId: "tsk_a004",
        taskTitle: "Add rate limiting to public API endpoints",
        cost_usd: 0.22,
        model: "claude-sonnet-4-5-20250929",
      },
      {
        taskId: "tsk_a005",
        taskTitle: "Migrate user table to UUID primary keys",
        cost_usd: 0.38,
        model: "claude-opus-4-6",
      },
      {
        taskId: "tsk_a009",
        taskTitle: "Fix N+1 query in billing endpoint",
        cost_usd: 0.15,
        model: "claude-sonnet-4-5-20250929",
      },
    ],
  },
  [PROJ_MYAPP_WEB]: {
    summary: {
      total_usd: 89.64,
      worker_usd: 57.42,
      brain_usd: 32.22,
      task_count: 28,
    },
    budgetLimit: 300,
    timeSeries: generateTimeSeries(30, 1.9, 1.1, 0.3),
    taskCosts: [
      {
        taskId: "tsk_m001",
        taskTitle: "Build onboarding wizard with 3 steps",
        cost_usd: 0.27,
        model: "claude-opus-4-6",
      },
      {
        taskId: "tsk_m003",
        taskTitle: "Add keyboard shortcuts for power users",
        cost_usd: 0.14,
        model: "claude-opus-4-6",
      },
      {
        taskId: "tsk_m004",
        taskTitle: "Fix hydration mismatch on dashboard page",
        cost_usd: 0.06,
        model: "claude-sonnet-4-5-20250929",
      },
      {
        taskId: "tsk_m006",
        taskTitle: "Implement drag-and-drop kanban board",
        cost_usd: 0.19,
        model: "claude-opus-4-6",
      },
      {
        taskId: "tsk_m002",
        taskTitle: "Implement search API with full-text indexing",
        cost_usd: 0.42,
        model: "o3",
      },
    ],
  },
  [PROJ_OSS_LIB]: {
    summary: {
      total_usd: 23.18,
      worker_usd: 15.41,
      brain_usd: 7.77,
      task_count: 11,
    },
    budgetLimit: 50,
    timeSeries: generateTimeSeries(30, 0.5, 0.25, 0.4),
    taskCosts: [
      {
        taskId: "tsk_s001",
        taskTitle: "Implement priority queue for render jobs",
        cost_usd: 0.21,
        model: "claude-sonnet-4-5-20250929",
      },
      {
        taskId: "tsk_s002",
        taskTitle: "Write comprehensive README with scheduler examples",
        cost_usd: 0.09,
        model: "claude-sonnet-4-5-20250929",
      },
      {
        taskId: "tsk_s003",
        taskTitle: "Set up CI pipeline with GitHub Actions",
        cost_usd: 0.11,
        model: "claude-sonnet-4-5-20250929",
      },
      {
        taskId: "tsk_s004",
        taskTitle: "Fix memory leak in recursive job dependency resolution",
        cost_usd: 0.07,
        model: "claude-sonnet-4-5-20250929",
      },
    ],
  },
  [PROJ_PXL_GPU]: {
    summary: {
      total_usd: 12.45,
      worker_usd: 8.3,
      brain_usd: 4.15,
      task_count: 5,
    },
    budgetLimit: 30,
    timeSeries: generateTimeSeries(14, 0.6, 0.3, 0.35),
    taskCosts: [
      {
        taskId: "tsk_px01",
        taskTitle: "Add Metal backend for M-series GPU support",
        cost_usd: 0.28,
        model: "claude-opus-4-6",
      },
    ],
  },
  [PROJ_PXL_API]: {
    summary: {
      total_usd: 6.18,
      worker_usd: 4.12,
      brain_usd: 2.06,
      task_count: 3,
    },
    budgetLimit: 20,
    timeSeries: generateTimeSeries(14, 0.3, 0.15, 0.3),
    taskCosts: [
      {
        taskId: "tsk_px03",
        taskTitle: "Handle timeout on long-running render jobs",
        cost_usd: 0.12,
        model: "claude-sonnet-4-5-20250929",
      },
    ],
  },
};

// ═══════════════════════════════════════════════════════════════════════════
// FLOWS
// ═══════════════════════════════════════════════════════════════════════════

export const MOCK_FLOW_TEMPLATES: FlowTemplate[] = [
  {
    id: "tmpl_pr_review",
    name: "PR Review",
    description:
      "AI-powered code review on every pull request. Checks for security, errors, test coverage, and performance.",
    trigger: {
      type: "event",
      event: "pr_opened",
      branches: ["main", "develop"],
    },
    steps: [
      {
        id: "s1",
        type: "action",
        label: "Fetch PR Diff",
        order: 0,
        action: "fetch_pr_diff",
      },
      {
        id: "s2",
        type: "ai_step",
        label: "Review Code",
        order: 1,
        ai_config: {
          persona: "pr_reviewer",
          default_instructions:
            "Review this pull request for security vulnerabilities, missing error handling, test coverage gaps, edge cases, and performance issues. Be concise and actionable.",
          custom_instructions: "",
          output_format: "review_comments",
        },
      },
      {
        id: "s3",
        type: "action",
        label: "Post Comments",
        order: 2,
        action: "post_github_comment",
      },
    ],
    approval_gate_enabled: true,
    category: "code_review",
  },
  {
    id: "tmpl_bug_reporter",
    name: "Automated Bug Reporter",
    description:
      "Periodically analyze CI/test failures, group related issues, and create bug tickets automatically.",
    trigger: { type: "schedule", cron: "0 9 * * *" },
    steps: [
      {
        id: "s1",
        type: "action",
        label: "Fetch CI Results",
        order: 0,
        action: "fetch_ci_results",
      },
      {
        id: "s2",
        type: "ai_step",
        label: "Analyze Failures",
        order: 1,
        ai_config: {
          persona: "bug_analyst",
          default_instructions:
            "Analyze test and CI failures. Group related failures by root cause. Assign severity (critical, high, medium, low). Generate structured bug tickets with title, description, and steps to reproduce.",
          custom_instructions: "",
          output_format: "bug_tickets",
        },
      },
      {
        id: "s3",
        type: "action",
        label: "Create Issues",
        order: 2,
        action: "create_github_issue",
      },
    ],
    approval_gate_enabled: true,
    category: "testing",
  },
  {
    id: "tmpl_deploy",
    name: "Deploy on Merge",
    description:
      "Run tests and deploy to staging when a PR is merged to main. Fast, no approval gate.",
    trigger: { type: "event", event: "pr_merged", branches: ["main"] },
    steps: [
      {
        id: "s1",
        type: "action",
        label: "Run Tests",
        order: 0,
        action: "trigger_github_action",
      },
      {
        id: "s2",
        type: "condition",
        label: "Tests Pass?",
        order: 1,
        condition: {
          field: "tests_passed",
          operator: "eq",
          value: "true",
          on_true: "s3",
          on_false: "s4",
        },
      },
      {
        id: "s3",
        type: "action",
        label: "Deploy to Staging",
        order: 2,
        action: "trigger_github_action",
      },
      {
        id: "s4",
        type: "action",
        label: "Notify Status",
        order: 3,
        action: "notify_activity_feed",
      },
    ],
    approval_gate_enabled: false,
    category: "deployment",
  },
  {
    id: "tmpl_retro",
    name: "Sprint Retrospective",
    description:
      "Generate a sprint retrospective summary with insights, action items, and recommendations.",
    trigger: { type: "manual" },
    steps: [
      {
        id: "s1",
        type: "action",
        label: "Gather Sprint Data",
        order: 0,
        action: "gather_sprint_data",
      },
      {
        id: "s2",
        type: "ai_step",
        label: "Generate Retro",
        order: 1,
        ai_config: {
          persona: "sprint_analyst",
          default_instructions:
            "Analyze sprint data: completed tasks, velocity, blockers, and team performance. Generate a retrospective covering what went well, what didn't, and actionable recommendations for the next sprint.",
          custom_instructions: "",
          output_format: "summary",
        },
      },
      {
        id: "s3",
        type: "action",
        label: "Save & Notify",
        order: 2,
        action: "save_retrospective",
      },
    ],
    approval_gate_enabled: true,
    category: "project_management",
  },
];

export const MOCK_FLOWS: Flow[] = [
  {
    id: "flow_001",
    workspace_id: WS_ACME,
    project_id: PROJ_ACME_FE,
    name: "PR Review",
    description:
      "AI code review on every PR to acme-frontend. Checks security, errors, and test coverage.",
    status: "active",
    trigger: {
      type: "event",
      event: "pr_opened",
      repo: "acme-corp/acme-frontend",
      branches: ["main"],
    },
    steps: MOCK_FLOW_TEMPLATES[0].steps,
    approval_gate_enabled: true,
    template_id: "tmpl_pr_review",
    created_at: daysAgo(12),
    updated_at: hoursAgo(2),
    total_runs: 34,
    last_run_at: hoursAgo(2),
  },
  {
    id: "flow_002",
    workspace_id: WS_ACME,
    project_id: PROJ_ACME_FE,
    name: "Nightly Bug Reporter",
    description:
      "Analyze CI failures every morning and create bug tickets for review.",
    status: "active",
    trigger: { type: "schedule", cron: "0 9 * * *" },
    steps: MOCK_FLOW_TEMPLATES[1].steps,
    approval_gate_enabled: true,
    template_id: "tmpl_bug_reporter",
    created_at: daysAgo(8),
    updated_at: hoursAgo(14),
    total_runs: 8,
    last_run_at: hoursAgo(14),
  },
  {
    id: "flow_003",
    workspace_id: WS_ACME,
    project_id: PROJ_ACME_FE,
    name: "Deploy on Merge",
    description: "Run tests and deploy to staging on every merge to main.",
    status: "active",
    trigger: {
      type: "event",
      event: "pr_merged",
      repo: "acme-corp/acme-frontend",
      branches: ["main"],
    },
    steps: MOCK_FLOW_TEMPLATES[2].steps,
    approval_gate_enabled: false,
    template_id: "tmpl_deploy",
    created_at: daysAgo(20),
    updated_at: daysAgo(1),
    total_runs: 52,
    last_run_at: daysAgo(1),
  },
  {
    id: "flow_004",
    workspace_id: WS_MYAPP,
    project_id: PROJ_MYAPP_WEB,
    name: "Sprint Retrospective",
    description: "Generate retrospective summary when a sprint wraps up.",
    status: "draft",
    trigger: { type: "manual" },
    steps: MOCK_FLOW_TEMPLATES[3].steps,
    approval_gate_enabled: true,
    template_id: "tmpl_retro",
    created_at: daysAgo(3),
    updated_at: daysAgo(3),
    total_runs: 0,
    last_run_at: null,
  },
];

// ─── Mock Flow Runs ─────────────────────────────────────────────────────────

export const MOCK_FLOW_RUNS: FlowRun[] = [
  // PR Review runs
  {
    id: "run_001",
    flow_id: "flow_001",
    status: "pending_approval",
    trigger_context: {
      type: "event",
      pr_number: 142,
      pr_title: "Fix auth session timeout handling",
      commit_sha: "a3f8c91",
      repo: "acme-corp/acme-frontend",
    },
    step_results: [
      {
        step_id: "s1",
        status: "success",
        output: { files_changed: 4, additions: 87, deletions: 23 },
        started_at: hoursAgo(2),
        completed_at: hoursAgo(2),
        duration_ms: 1200,
      },
      {
        step_id: "s2",
        status: "success",
        output: {
          comments: [
            {
              file: "src/auth/session.ts",
              line: 42,
              severity: "high",
              message:
                "Session token is stored in localStorage without encryption. Consider using httpOnly cookies or encrypted storage.",
            },
            {
              file: "src/auth/session.ts",
              line: 67,
              severity: "high",
              message:
                "Missing error handling for expired refresh tokens. If refreshToken() fails, the user will see a blank page instead of being redirected to login.",
            },
            {
              file: "src/auth/middleware.ts",
              line: 15,
              severity: "medium",
              message:
                "The timeout value is hardcoded to 3600s. Consider making this configurable via environment variable.",
            },
          ],
        },
        started_at: hoursAgo(2),
        completed_at: hoursAgo(2),
        duration_ms: 3400,
      },
    ],
    approval: {
      summary: "Found 2 high-severity issues and 1 suggestion in PR #142",
      proposed_actions: [
        {
          type: "review_comment",
          file: "src/auth/session.ts",
          line: 42,
          severity: "high",
          message:
            "Session token is stored in localStorage without encryption. Consider using httpOnly cookies or encrypted storage.",
        },
        {
          type: "review_comment",
          file: "src/auth/session.ts",
          line: 67,
          severity: "high",
          message:
            "Missing error handling for expired refresh tokens. If refreshToken() fails, the user will see a blank page instead of being redirected to login.",
        },
        {
          type: "review_comment",
          file: "src/auth/middleware.ts",
          line: 15,
          severity: "medium",
          message:
            "The timeout value is hardcoded to 3600s. Consider making this configurable via environment variable.",
        },
      ],
      decision: "pending",
      decided_at: null,
      decided_by: null,
      chat_thread_id: null,
    },
    started_at: hoursAgo(2),
    completed_at: null,
    duration_ms: null,
  },
  {
    id: "run_002",
    flow_id: "flow_001",
    status: "completed",
    trigger_context: {
      type: "event",
      pr_number: 139,
      pr_title: "Add dark mode toggle to settings page",
      commit_sha: "b7e2d44",
      repo: "acme-corp/acme-frontend",
    },
    step_results: [
      {
        step_id: "s1",
        status: "success",
        output: { files_changed: 3, additions: 45, deletions: 8 },
        started_at: daysAgo(1),
        completed_at: daysAgo(1),
        duration_ms: 980,
      },
      {
        step_id: "s2",
        status: "success",
        output: {
          comments: [
            {
              file: "src/components/settings.tsx",
              line: 22,
              severity: "low",
              message:
                "Consider using CSS custom properties for theme colors instead of Tailwind dark: variants for easier maintenance.",
            },
          ],
        },
        started_at: daysAgo(1),
        completed_at: daysAgo(1),
        duration_ms: 2800,
      },
      {
        step_id: "s3",
        status: "success",
        output: { comments_posted: 1 },
        started_at: daysAgo(1),
        completed_at: daysAgo(1),
        duration_ms: 600,
      },
    ],
    approval: {
      summary: "1 low-severity suggestion for PR #139",
      proposed_actions: [
        {
          type: "review_comment",
          file: "src/components/settings.tsx",
          line: 22,
          severity: "low",
          message: "Consider using CSS custom properties for theme colors.",
        },
      ],
      decision: "approved",
      decided_at: daysAgo(1),
      decided_by: "krtinshet",
      chat_thread_id: null,
    },
    started_at: daysAgo(1),
    completed_at: daysAgo(1),
    duration_ms: 4380,
  },
  {
    id: "run_003",
    flow_id: "flow_001",
    status: "rejected",
    trigger_context: {
      type: "event",
      pr_number: 137,
      pr_title: "Refactor user API endpoints",
      commit_sha: "c1d9f03",
      repo: "acme-corp/acme-frontend",
    },
    step_results: [
      {
        step_id: "s1",
        status: "success",
        output: { files_changed: 12, additions: 340, deletions: 290 },
        started_at: daysAgo(3),
        completed_at: daysAgo(3),
        duration_ms: 1500,
      },
      {
        step_id: "s2",
        status: "success",
        output: { comments: [] },
        started_at: daysAgo(3),
        completed_at: daysAgo(3),
        duration_ms: 5200,
      },
    ],
    approval: {
      summary:
        "Large refactor (12 files) — AI flagged 0 issues but review may be incomplete due to diff size",
      proposed_actions: [],
      decision: "rejected",
      decided_at: daysAgo(3),
      decided_by: "krtinshet",
      chat_thread_id: null,
    },
    started_at: daysAgo(3),
    completed_at: daysAgo(3),
    duration_ms: 6700,
  },
  // Bug Reporter runs
  {
    id: "run_004",
    flow_id: "flow_002",
    status: "pending_approval",
    trigger_context: {
      type: "schedule",
      scheduled_at: hoursAgo(14),
    },
    step_results: [
      {
        step_id: "s1",
        status: "success",
        output: { total_runs: 48, failed: 3, passed: 45 },
        started_at: hoursAgo(14),
        completed_at: hoursAgo(14),
        duration_ms: 2100,
      },
      {
        step_id: "s2",
        status: "success",
        output: {
          bugs: [
            {
              title: "Auth token refresh fails silently on slow connections",
              severity: "high",
              test: "test_auth_refresh_timeout",
              root_cause: "Missing timeout configuration in fetch wrapper",
            },
            {
              title: "Dashboard chart renders empty on first load",
              severity: "medium",
              test: "test_dashboard_chart_init",
              root_cause:
                "Race condition between data fetch and chart initialization",
            },
          ],
        },
        started_at: hoursAgo(14),
        completed_at: hoursAgo(14),
        duration_ms: 4500,
      },
    ],
    approval: {
      summary: "Found 2 bugs from 3 test failures (1 flaky test ignored)",
      proposed_actions: [
        {
          type: "github_issue",
          title: "Auth token refresh fails silently on slow connections",
          severity: "high",
          body: "## Description\nThe auth token refresh mechanism fails without user feedback when network latency exceeds 5s.\n\n## Steps to Reproduce\n1. Throttle network to Slow 3G\n2. Wait for token expiry (1h)\n3. Observe silent failure\n\n## Root Cause\nMissing timeout configuration in the fetch wrapper used by `refreshToken()`.",
          labels: ["bug", "auth", "high-priority"],
        },
        {
          type: "github_issue",
          title: "Dashboard chart renders empty on first load",
          severity: "medium",
          body: "## Description\nThe dashboard performance chart shows an empty container on initial page load.\n\n## Steps to Reproduce\n1. Navigate to /dashboard\n2. Observe empty chart area for ~500ms\n\n## Root Cause\nRace condition: chart component mounts before the data fetch completes. `useEffect` dependency array is missing `data`.",
          labels: ["bug", "dashboard", "ux"],
        },
      ],
      decision: "pending",
      decided_at: null,
      decided_by: null,
      chat_thread_id: null,
    },
    started_at: hoursAgo(14),
    completed_at: null,
    duration_ms: null,
  },
  {
    id: "run_005",
    flow_id: "flow_002",
    status: "completed",
    trigger_context: {
      type: "schedule",
      scheduled_at: daysAgo(1),
    },
    step_results: [
      {
        step_id: "s1",
        status: "success",
        output: { total_runs: 48, failed: 0, passed: 48 },
        started_at: daysAgo(1),
        completed_at: daysAgo(1),
        duration_ms: 1900,
      },
      {
        step_id: "s2",
        status: "success",
        output: { bugs: [] },
        started_at: daysAgo(1),
        completed_at: daysAgo(1),
        duration_ms: 1200,
      },
    ],
    started_at: daysAgo(1),
    completed_at: daysAgo(1),
    duration_ms: 3100,
  },
  // Deploy on Merge runs
  {
    id: "run_006",
    flow_id: "flow_003",
    status: "completed",
    trigger_context: {
      type: "event",
      pr_number: 138,
      pr_title: "Update dependencies and fix breaking changes",
      commit_sha: "d4e5f67",
      repo: "acme-corp/acme-frontend",
    },
    step_results: [
      {
        step_id: "s1",
        status: "success",
        output: { workflow: "test-suite", run_id: "9281" },
        started_at: daysAgo(1),
        completed_at: daysAgo(1),
        duration_ms: 45000,
      },
      {
        step_id: "s2",
        status: "success",
        output: { result: true },
        started_at: daysAgo(1),
        completed_at: daysAgo(1),
        duration_ms: 10,
      },
      {
        step_id: "s3",
        status: "success",
        output: { workflow: "deploy-staging", run_id: "9282" },
        started_at: daysAgo(1),
        completed_at: daysAgo(1),
        duration_ms: 32000,
      },
      {
        step_id: "s4",
        status: "success",
        output: { message: "Deployed to staging successfully" },
        started_at: daysAgo(1),
        completed_at: daysAgo(1),
        duration_ms: 200,
      },
    ],
    started_at: daysAgo(1),
    completed_at: daysAgo(1),
    duration_ms: 77210,
  },
  {
    id: "run_007",
    flow_id: "flow_003",
    status: "failed",
    trigger_context: {
      type: "event",
      pr_number: 136,
      pr_title: "Add real-time notification system",
      commit_sha: "e8f9a01",
      repo: "acme-corp/acme-frontend",
    },
    step_results: [
      {
        step_id: "s1",
        status: "success",
        output: { workflow: "test-suite", run_id: "9270" },
        started_at: daysAgo(4),
        completed_at: daysAgo(4),
        duration_ms: 52000,
      },
      {
        step_id: "s2",
        status: "failed",
        output: { result: false, failed_tests: 3 },
        started_at: daysAgo(4),
        completed_at: daysAgo(4),
        duration_ms: 10,
      },
      {
        step_id: "s3",
        status: "skipped",
        output: null,
        started_at: daysAgo(4),
        completed_at: daysAgo(4),
        duration_ms: 0,
      },
      {
        step_id: "s4",
        status: "success",
        output: { message: "Deploy skipped — 3 tests failed" },
        started_at: daysAgo(4),
        completed_at: daysAgo(4),
        duration_ms: 200,
      },
    ],
    started_at: daysAgo(4),
    completed_at: daysAgo(4),
    duration_ms: 52210,
  },
];

// ═══════════════════════════════════════════════════════════════════════════
// LOOKUP HELPERS
// ═══════════════════════════════════════════════════════════════════════════

export function getWorkspace(id: string): ExtendedWorkspace | undefined {
  return MOCK_WORKSPACES.find((w) => w.id === id);
}

export function getProjectsForWorkspace(
  workspaceId: string,
): ExtendedProject[] {
  return MOCK_PROJECTS.filter((p) => p.workspace_id === workspaceId);
}

export function getTasksForWorkspace(workspaceId: string) {
  return MOCK_TASKS.filter((t) => t.workspace_id === workspaceId);
}

export function getSprintsForWorkspace(workspaceId: string) {
  return MOCK_SPRINTS.filter((s) => s.workspace_id === workspaceId);
}

export function getThreadsForWorkspace(workspaceId: string) {
  return MOCK_THREADS.filter((t) => t.workspaceId === workspaceId);
}

export function getMessagesForThread(threadId: string) {
  return MOCK_MESSAGES.filter((m) => m.threadId === threadId);
}

export function getActivityForWorkspace(workspaceId: string) {
  return MOCK_ACTIVITY.filter((e) => e.workspace_id === workspaceId);
}

export function getCostsForWorkspace(
  workspaceId: string,
): WorkspaceCostData | undefined {
  return MOCK_COSTS[workspaceId];
}

export function getAgentRunForTask(taskId: string): AgentRun | undefined {
  return MOCK_AGENT_RUNS.find((r) => r.taskId === taskId);
}

export function getRunningTasks(workspaceId: string) {
  return MOCK_TASKS.filter(
    (t) => t.workspace_id === workspaceId && t.status === "running",
  );
}

export function getFlowsForWorkspace(workspaceId: string): Flow[] {
  return MOCK_FLOWS.filter((f) => f.workspace_id === workspaceId);
}

export function getFlowTemplates(): FlowTemplate[] {
  return MOCK_FLOW_TEMPLATES;
}

export function getFlowRunsForFlow(flowId: string): FlowRun[] {
  return MOCK_FLOW_RUNS.filter((r) => r.flow_id === flowId);
}

export function getPendingApprovals(projectId: string): FlowRun[] {
  const projectFlowIds = new Set(
    MOCK_FLOWS.filter((f) => f.project_id === projectId).map((f) => f.id),
  );
  return MOCK_FLOW_RUNS.filter(
    (r) => r.status === "pending_approval" && projectFlowIds.has(r.flow_id),
  );
}

export function getFlowById(flowId: string): Flow | undefined {
  return MOCK_FLOWS.find((f) => f.id === flowId);
}

// ─── Project-scoped lookup helpers ──────────────────────────────────────────

export function getActivityForProject(projectId: string): ActivityEvent[] {
  return MOCK_ACTIVITY.filter((e) => e.project_id === projectId);
}

export function getCostsForProject(
  projectId: string,
): WorkspaceCostData | undefined {
  return MOCK_COSTS[projectId];
}

export function getRunningTasksForProject(projectId: string) {
  return MOCK_TASKS.filter(
    (t) => t.project_id === projectId && t.status === "running",
  );
}

export function getFlowsForProject(projectId: string): Flow[] {
  return MOCK_FLOWS.filter((f) => f.project_id === projectId);
}

export function getPendingApprovalsForProject(projectId: string): FlowRun[] {
  return getPendingApprovals(projectId);
}

export function getSprintsForProject(projectId: string): SprintWithTasks[] {
  return MOCK_SPRINTS.filter((s) => s.project_id === projectId);
}
