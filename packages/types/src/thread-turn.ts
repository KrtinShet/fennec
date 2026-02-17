export type TurnStatus = "pending" | "processing" | "completed" | "failed";
export type PermissionMode = "plan" | "full";

export interface ThreadTurn {
  id: string;
  threadId: string;
  status: TurnStatus;
  promptMessageId: string;
  permissionMode: PermissionMode;
  model: string;
  retryCount: number;
  retryAfter: Date | null;
  errorMessage: string | null;
  failedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}
