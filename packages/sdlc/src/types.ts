/**
 * Workflow types for the SDLC engine.
 *
 * Two workflow types:
 * - "full": Idea → Elaboration → Proposal → Task → Execute → Verify (AI-DLC for big features)
 * - "light": Task → Execute → Verify (for bugs and small tasks)
 */

export type WorkflowType = "full" | "light";

/** All possible step names across both workflow types. */
export type StepName =
  | "idea"
  | "elaboration"
  | "proposal"
  | "task"
  | "execute"
  | "verify";

/** Status of an individual workflow step. */
export type StepStatus = "pending" | "active" | "completed" | "skipped" | "failed";

/** Status of the overall workflow. */
export type WorkflowStatus = "pending" | "active" | "completed" | "failed" | "cancelled";

/** A single step in a workflow. */
export interface WorkflowStep {
  name: StepName;
  status: StepStatus;
  enteredAt?: string;
  completedAt?: string;
  metadata?: Record<string, unknown>;
}

/** A workflow instance tracking a piece of work through the SDLC. */
export interface Workflow {
  id: string;
  type: WorkflowType;
  status: WorkflowStatus;
  taskId: string;
  projectId: string;
  steps: WorkflowStep[];
  currentStep: StepName | null;
  createdAt: string;
  updatedAt: string;
}

/** Input used to classify which workflow type applies. */
export interface WorkflowClassificationInput {
  taskId: string;
  projectId: string;
  title: string;
  description: string;
  tags: string[];
  priority: string;
  /** Estimated story points / complexity. */
  complexity?: number;
}

/** Events emitted by the workflow engine. */
export interface WorkflowEvent {
  workflowId: string;
  taskId: string;
  projectId: string;
}

export interface WorkflowStepTransitionEvent extends WorkflowEvent {
  step: StepName;
  fromStatus: StepStatus;
  toStatus: StepStatus;
}

export interface WorkflowStatusChangeEvent extends WorkflowEvent {
  from: WorkflowStatus;
  to: WorkflowStatus;
}
