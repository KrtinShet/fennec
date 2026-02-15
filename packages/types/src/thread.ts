export type ThreadStatus =
  | "active"
  | "working"
  | "awaiting_input"
  | "complete"
  | "archived"
  | "locked"
  | "deleted";

export type LockType = "local" | "cloud";

export type MessageSource = "web" | "cloud" | "local" | "system";

export type SyncDirection = "upload" | "download";

export type AgentType = "claude" | "gemini" | "codex" | "amp" | "opencode";

export interface Thread {
  id: string;
  workspaceId: string;
  projectId: string;
  name: string;
  status: ThreadStatus;
  agentType?: AgentType | null;
  model?: string | null;
  sessionId?: string | null;
  sandboxId?: string | null;
  sandboxProvider?: string | null;
  lockedBy?: string | null;
  lockType?: LockType | null;
  lockedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SessionSync {
  id: string;
  threadId: string;
  userId: string;
  direction: SyncDirection;
  sessionId: string;
  commitSha?: string | null;
  messageCount: number;
  createdAt: Date;
}
