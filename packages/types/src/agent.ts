export type AgentStatus = "idle" | "running" | "error" | "stopped";

export interface Agent {
  id: string;
  workspaceId: string;
  threadId: string;
  status: AgentStatus;
  sandboxId: string | null;
  createdAt: Date;
  updatedAt: Date;
}
