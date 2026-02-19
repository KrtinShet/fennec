/**
 * ExecutionContextStatus matches the DB enum in packages/db/src/schema/execution-context.ts (execution_context_status).
 */
export type ExecutionContextStatus =
  | "idle"
  | "provisioning"
  | "booting"
  | "running"
  | "waiting"
  | "complete"
  | "error"
  | "archived";

export interface ExecutionContext {
  id: string;
  workspaceId: string;
  projectId: string | null;
  status: ExecutionContextStatus;
  sandboxId: string | null;
  sandboxProvider: "e2b" | "docker" | "daytona" | "mock" | null;
  sandboxStatus: string | null;
  bootingSubstatus: string | null;
  sessionId: string | null;
  daemonToken: string | null;
  lockedBy: string | null;
  lockType: "local" | "cloud" | null;
  lockedAt: Date | null;
  featureBranch: string | null;
  diffFilesChanged: number | null;
  diffInsertions: number | null;
  diffDeletions: number | null;
  headless: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ConversationExecution {
  id: string;
  conversationId: string;
  executionContextId: string;
  role: "primary" | "parallel" | "background";
  createdAt: Date;
}
