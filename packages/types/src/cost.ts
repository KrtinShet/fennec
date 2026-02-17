export interface CostEvent {
  id: string;
  workspaceId: string;
  projectId: string;
  taskId: string | null;
  threadId: string | null;
  type: string;
  model: string | null;
  inputTokens: number;
  outputTokens: number;
  amountUsd: number;
  metadata: unknown;
  createdAt: Date;
}
