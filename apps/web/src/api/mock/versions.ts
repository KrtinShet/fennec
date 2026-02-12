// ─── Mock Version Data ──────────────────────────────────────────────────────

export interface Version {
  id: string;
  number: string; // "v1", "v2", "v3"
  timestamp: string;
  description: string;
  author: string; // agent name
  filesChanged: number;
  linesAdded: number;
  linesRemoved: number;
  previewUrl?: string;
  status: "deployed" | "building" | "failed" | "pending";
}

// ─── Task Versions ──────────────────────────────────────────────────────────

export const MOCK_TASK_VERSIONS: Record<string, Version[]> = {
  tsk_a001: [
    {
      id: "tsk_a001_v3",
      number: "v3",
      timestamp: "2 hours ago",
      description: "Added responsive breakpoints and mobile nav",
      author: "claude-opus",
      filesChanged: 4,
      linesAdded: 87,
      linesRemoved: 12,
      previewUrl: "https://preview-v3--baarazify-app.fennec.dev",
      status: "deployed",
    },
    {
      id: "tsk_a001_v2",
      number: "v2",
      timestamp: "5 hours ago",
      description: "Implemented header component with search",
      author: "claude-opus",
      filesChanged: 3,
      linesAdded: 124,
      linesRemoved: 0,
      previewUrl: "https://preview-v2--baarazify-app.fennec.dev",
      status: "deployed",
    },
    {
      id: "tsk_a001_v1",
      number: "v1",
      timestamp: "1 day ago",
      description: "Initial layout scaffold and routing",
      author: "claude-sonnet",
      filesChanged: 6,
      linesAdded: 245,
      linesRemoved: 0,
      previewUrl: "https://preview-v1--baarazify-app.fennec.dev",
      status: "deployed",
    },
  ],
  tsk_a002: [
    {
      id: "tsk_a002_v2",
      number: "v2",
      timestamp: "3 hours ago",
      description: "Added PKCE flow and token refresh logic",
      author: "claude-opus",
      filesChanged: 5,
      linesAdded: 156,
      linesRemoved: 23,
      previewUrl: "https://preview-v2--baarazify-auth.fennec.dev",
      status: "deployed",
    },
    {
      id: "tsk_a002_v1",
      number: "v1",
      timestamp: "8 hours ago",
      description: "OAuth2 provider integration scaffold",
      author: "claude-sonnet",
      filesChanged: 4,
      linesAdded: 198,
      linesRemoved: 0,
      previewUrl: "https://preview-v1--baarazify-auth.fennec.dev",
      status: "deployed",
    },
  ],
  tsk_a003: [
    {
      id: "tsk_a003_v1",
      number: "v1",
      timestamp: "30 minutes ago",
      description: "Building database migration scripts",
      author: "codex",
      filesChanged: 2,
      linesAdded: 45,
      linesRemoved: 0,
      status: "building",
    },
  ],
  tsk_a004: [
    {
      id: "tsk_a004_v2",
      number: "v2",
      timestamp: "1 hour ago",
      description: "Added error boundary and retry logic",
      author: "claude-opus",
      filesChanged: 3,
      linesAdded: 67,
      linesRemoved: 14,
      previewUrl: "https://preview-v2--baarazify-app.fennec.dev",
      status: "deployed",
    },
    {
      id: "tsk_a004_v1",
      number: "v1",
      timestamp: "4 hours ago",
      description: "Initial API client with type-safe endpoints",
      author: "claude-opus",
      filesChanged: 7,
      linesAdded: 312,
      linesRemoved: 0,
      previewUrl: "https://preview-v1--baarazify-app.fennec.dev",
      status: "deployed",
    },
  ],
  tsk_a005: [
    {
      id: "tsk_a005_v1",
      number: "v1",
      timestamp: "6 hours ago",
      description: "Test suite scaffold with fixtures",
      author: "codex",
      filesChanged: 8,
      linesAdded: 420,
      linesRemoved: 0,
      previewUrl: "https://preview-v1--baarazify-tests.fennec.dev",
      status: "failed",
    },
  ],
};

// ─── Sprint Versions (aggregate of task versions) ───────────────────────────

export const MOCK_SPRINT_VERSIONS: Record<string, Version[]> = {
  spr_auth_v1: [
    {
      id: "spr_auth_v5",
      number: "v5",
      timestamp: "1 hour ago",
      description: "MFA implementation with TOTP support",
      author: "claude-opus",
      filesChanged: 6,
      linesAdded: 234,
      linesRemoved: 18,
      previewUrl: "https://preview-v5--auth-sprint.fennec.dev",
      status: "deployed",
    },
    {
      id: "spr_auth_v4",
      number: "v4",
      timestamp: "4 hours ago",
      description: "Password reset flow with email verification",
      author: "claude-opus",
      filesChanged: 5,
      linesAdded: 189,
      linesRemoved: 12,
      previewUrl: "https://preview-v4--auth-sprint.fennec.dev",
      status: "deployed",
    },
    {
      id: "spr_auth_v3",
      number: "v3",
      timestamp: "8 hours ago",
      description: "Session refresh endpoint and JWT rotation",
      author: "claude-sonnet",
      filesChanged: 3,
      linesAdded: 145,
      linesRemoved: 28,
      previewUrl: "https://preview-v3--auth-sprint.fennec.dev",
      status: "deployed",
    },
    {
      id: "spr_auth_v2",
      number: "v2",
      timestamp: "1 day ago",
      description: "Integration test suite for auth endpoints",
      author: "codex",
      filesChanged: 9,
      linesAdded: 567,
      linesRemoved: 0,
      previewUrl: "https://preview-v2--auth-sprint.fennec.dev",
      status: "deployed",
    },
    {
      id: "spr_auth_v1",
      number: "v1",
      timestamp: "2 days ago",
      description: "Initial auth module scaffold with OAuth2",
      author: "claude-sonnet",
      filesChanged: 12,
      linesAdded: 890,
      linesRemoved: 0,
      previewUrl: "https://preview-v1--auth-sprint.fennec.dev",
      status: "deployed",
    },
  ],
  spr_api_v2: [
    {
      id: "spr_api_v4",
      number: "v4",
      timestamp: "2 hours ago",
      description: "Batch operations and ETag caching support",
      author: "claude-opus",
      filesChanged: 7,
      linesAdded: 278,
      linesRemoved: 45,
      previewUrl: "https://preview-v4--api-sprint.fennec.dev",
      status: "deployed",
    },
    {
      id: "spr_api_v3",
      number: "v3",
      timestamp: "6 hours ago",
      description: "API key rotation and CORS configuration",
      author: "claude-opus",
      filesChanged: 4,
      linesAdded: 156,
      linesRemoved: 23,
      previewUrl: "https://preview-v3--api-sprint.fennec.dev",
      status: "deployed",
    },
    {
      id: "spr_api_v2",
      number: "v2",
      timestamp: "1 day ago",
      description: "Pagination, logging, and OpenAPI spec",
      author: "claude-sonnet",
      filesChanged: 8,
      linesAdded: 412,
      linesRemoved: 67,
      previewUrl: "https://preview-v2--api-sprint.fennec.dev",
      status: "deployed",
    },
    {
      id: "spr_api_v1",
      number: "v1",
      timestamp: "3 days ago",
      description: "API v2 endpoint scaffold with typed routes",
      author: "claude-sonnet",
      filesChanged: 15,
      linesAdded: 1240,
      linesRemoved: 0,
      previewUrl: "https://preview-v1--api-sprint.fennec.dev",
      status: "deployed",
    },
  ],
  spr_week_12: [
    {
      id: "spr_w12_v2",
      number: "v2",
      timestamp: "3 hours ago",
      description: "Email verification flow implementation",
      author: "claude-opus",
      filesChanged: 4,
      linesAdded: 167,
      linesRemoved: 8,
      status: "building",
    },
    {
      id: "spr_w12_v1",
      number: "v1",
      timestamp: "1 day ago",
      description: "Beta launch checklist and verification setup",
      author: "claude-sonnet",
      filesChanged: 3,
      linesAdded: 89,
      linesRemoved: 0,
      previewUrl: "https://preview-v1--week12.fennec.dev",
      status: "deployed",
    },
  ],
};

// Default fallback versions for tasks/sprints without specific entries
export const DEFAULT_TASK_VERSIONS: Version[] = [
  {
    id: "default_v2",
    number: "v2",
    timestamp: "3 hours ago",
    description: "Implemented core feature with edge case handling",
    author: "claude-opus",
    filesChanged: 4,
    linesAdded: 96,
    linesRemoved: 14,
    previewUrl: "https://preview-v2--default.fennec.dev",
    status: "deployed",
  },
  {
    id: "default_v1",
    number: "v1",
    timestamp: "1 day ago",
    description: "Initial implementation scaffold",
    author: "claude-sonnet",
    filesChanged: 3,
    linesAdded: 145,
    linesRemoved: 0,
    previewUrl: "https://preview-v1--default.fennec.dev",
    status: "deployed",
  },
];

export const DEFAULT_SPRINT_VERSIONS: Version[] = [
  {
    id: "default_sp_v1",
    number: "v1",
    timestamp: "1 day ago",
    description: "Sprint initial scaffold and task setup",
    author: "claude-sonnet",
    filesChanged: 5,
    linesAdded: 230,
    linesRemoved: 0,
    previewUrl: "https://preview-v1--sprint.fennec.dev",
    status: "deployed",
  },
];

// Helpers
export function getTaskVersions(taskId: string): Version[] {
  return MOCK_TASK_VERSIONS[taskId] ?? DEFAULT_TASK_VERSIONS;
}

export function getSprintVersions(sprintId: string): Version[] {
  return MOCK_SPRINT_VERSIONS[sprintId] ?? DEFAULT_SPRINT_VERSIONS;
}
