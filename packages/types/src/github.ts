// ─── GitHub App Types ───────────────────────────────────────────────────────

export interface GitHubInstallation {
  id: number;
  account: {
    login: string;
    id: number;
    type: "User" | "Organization";
    avatarUrl?: string;
  };
  appId: number;
  targetType: "User" | "Organization";
  permissions: Record<string, string>;
  events: string[];
  repositorySelection: "all" | "selected";
  createdAt: string;
  updatedAt: string;
  suspendedAt?: string | null;
}

export interface GitHubPullRequest {
  id: number;
  number: number;
  title: string;
  body: string | null;
  state: "open" | "closed";
  merged: boolean;
  draft: boolean;
  headRef: string;
  baseRef: string;
  headSha: string;
  htmlUrl: string;
  user: {
    login: string;
    id: number;
  };
  createdAt: string;
  updatedAt: string;
  mergedAt?: string | null;
  closedAt?: string | null;
}

export interface GitHubCheckRun {
  id: number;
  name: string;
  headSha: string;
  status: "queued" | "in_progress" | "completed";
  conclusion:
    | "success"
    | "failure"
    | "neutral"
    | "cancelled"
    | "skipped"
    | "timed_out"
    | "action_required"
    | null;
  startedAt?: string;
  completedAt?: string;
  output: {
    title: string | null;
    summary: string | null;
    text: string | null;
  };
  htmlUrl: string;
}

export type GitHubWebhookEventAction = string;

export interface GitHubWebhookEvent<T = unknown> {
  action: GitHubWebhookEventAction;
  installation?: { id: number };
  repository?: {
    id: number;
    fullName: string;
    owner: { login: string };
    name: string;
    defaultBranch: string;
    private: boolean;
  };
  sender?: {
    login: string;
    id: number;
  };
  payload: T;
}

export interface GitHubInstallationToken {
  token: string;
  expiresAt: string;
  installationId: number;
}
