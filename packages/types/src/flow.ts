export type FlowStatus = "active" | "disabled" | "draft";

export type FlowRunStatus =
  | "running"
  | "pending_approval"
  | "approved"
  | "rejected"
  | "failed"
  | "completed";

export type FlowApprovalStatus = "pending" | "approved" | "rejected";

export interface FlowTemplate {
  id: string;
  name: string;
  description: string | null;
  category: string;
  config: unknown;
  createdAt: Date;
  updatedAt: Date;
}

export interface Flow {
  id: string;
  name: string;
  description: string | null;
  projectId: string;
  templateId: string | null;
  config: unknown;
  status: FlowStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface FlowRun {
  id: string;
  flowId: string;
  status: FlowRunStatus;
  input: unknown;
  output: unknown;
  startedAt: Date;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface FlowApproval {
  id: string;
  flowRunId: string;
  status: FlowApprovalStatus;
  approvedBy: string | null;
  comment: string | null;
  createdAt: Date;
  updatedAt: Date;
}
