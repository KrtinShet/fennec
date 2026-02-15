import type {
  SandboxProvider,
  SandboxStatus,
  ISandboxSession,
} from "@fennec/sandbox";

// ─── Sandbox Manager Types ───────────────────────────────────────────────────

export interface GetOrCreateSandboxForThreadOptions {
  db: any; // DB type
  threadId: string;
  workspaceId: string;
  provider?: SandboxProvider;
  repositoryUrl?: string;
  branch?: string;
  githubToken?: string;
  agentCredentials?: Record<string, string>;
  envVars?: Record<string, string>;
  onStatusUpdate?: (status: SandboxStatus, message?: string) => void;
}

export interface GetOrCreateSandboxResult {
  session: ISandboxSession;
  sandboxId: string;
  isNew: boolean;
}

// ─── Queue Processor Types ───────────────────────────────────────────────────

export interface TokenBucket {
  tokens: number;
  lastRefill: number;
}

export interface QueueProcessorConfig {
  pollIntervalMs: number;
  maxConcurrent: number;
  daemonToken: string;
  defaultModel: string;
  socketPath: string;
}

// ─── Turn Processor Types ───────────────────────────────────────────────────

export type TurnStatus = "pending" | "processing" | "completed" | "failed";
export type PermissionMode = "plan" | "full";

export interface TurnProcessorConfig {
  pollIntervalMs: number;
  maxConcurrentPerWorkspace: number;
  daemonToken: string;
  defaultModel: string;
  socketPath: string;
}

// ─── Daemon Event Types ──────────────────────────────────────────────────────

export interface ThreadMessageInsert {
  threadId: string;
  role: "user" | "assistant" | "system";
  content: string;
  metadata: Record<string, unknown>;
}
