export type FlowRunStepStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "skipped";

export interface FlowRunStep {
  id: string;
  flowRunId: string;
  nodeId: string;
  nodeName: string | null;
  nodeType: string | null;
  status: FlowRunStepStatus;
  input: unknown;
  output: unknown;
  error: string | null;
  startedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}
