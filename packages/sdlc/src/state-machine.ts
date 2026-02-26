import type {
  WorkflowType,
  StepName,
  StepStatus,
  WorkflowStep,
  WorkflowStatus,
} from "./types.js";

/** Step sequences for each workflow type. */
const STEP_SEQUENCES: Record<WorkflowType, StepName[]> = {
  full: ["idea", "elaboration", "proposal", "task", "execute", "verify"],
  light: ["task", "execute", "verify"],
};

/** Valid step-level transitions. */
const VALID_STEP_TRANSITIONS: Record<StepStatus, StepStatus[]> = {
  pending: ["active", "skipped"],
  active: ["completed", "failed"],
  completed: [],
  skipped: [],
  failed: ["active"], // allow retry
};

/** Create the initial steps array for a workflow type. */
export function createSteps(type: WorkflowType): WorkflowStep[] {
  return STEP_SEQUENCES[type].map((name) => ({
    name,
    status: "pending" as const,
  }));
}

/** Get the ordered step names for a workflow type. */
export function getStepSequence(type: WorkflowType): StepName[] {
  return STEP_SEQUENCES[type];
}

/** Check if a step-level transition is valid. */
export function isValidStepTransition(
  from: StepStatus,
  to: StepStatus,
): boolean {
  return VALID_STEP_TRANSITIONS[from].includes(to);
}

/** Find the next pending step after the current one. */
export function findNextStep(
  steps: WorkflowStep[],
): StepName | null {
  const next = steps.find((s) => s.status === "pending");
  return next?.name ?? null;
}

/** Derive overall workflow status from step states. */
export function deriveWorkflowStatus(
  steps: WorkflowStep[],
): WorkflowStatus {
  if (steps.some((s) => s.status === "failed")) return "failed";
  if (steps.every((s) => s.status === "completed" || s.status === "skipped")) {
    return "completed";
  }
  if (steps.some((s) => s.status === "active")) return "active";
  return "pending";
}

/** Get a step by name from the steps array. */
export function getStep(
  steps: WorkflowStep[],
  name: StepName,
): WorkflowStep | undefined {
  return steps.find((s) => s.name === name);
}
