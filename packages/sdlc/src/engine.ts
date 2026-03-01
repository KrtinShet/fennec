import type { EventBus } from "@fennec/core";
import { type PluginLogger, noopLogger } from "@fennec/shared";
import type {
  Workflow,
  WorkflowType,
  WorkflowStatus,
  StepName,
  StepStatus,
  WorkflowClassificationInput,
  WorkflowStep,
} from "./types.js";
import { classifyWorkflow } from "./classifier.js";
import {
  createSteps,
  isValidStepTransition,
  findNextStep,
  deriveWorkflowStatus,
  getStep,
} from "./state-machine.js";

/**
 * The SDLC workflow engine. Manages workflow lifecycle and step transitions.
 *
 * Full workflow (AI-DLC): Idea → Elaboration → Proposal → Task → Execute → Verify
 * Light workflow:          Task → Execute → Verify
 */
export class WorkflowEngine {
  private readonly bus: EventBus;
  private readonly log: PluginLogger;
  private readonly workflows = new Map<string, Workflow>();
  /** Reverse lookup: taskId → workflowId. */
  private readonly taskIndex = new Map<string, string>();

  constructor(bus: EventBus, log?: PluginLogger) {
    this.bus = bus;
    this.log = log ?? noopLogger;
  }

  /**
   * Create a new workflow for a task. Automatically classifies the workflow type
   * unless explicitly overridden.
   */
  create(
    input: WorkflowClassificationInput,
    typeOverride?: WorkflowType,
  ): Workflow {
    const type = typeOverride ?? classifyWorkflow(input);
    const now = new Date().toISOString();

    const workflow: Workflow = {
      id: `wf-${input.taskId}`,
      type,
      status: "pending",
      taskId: input.taskId,
      projectId: input.projectId,
      steps: createSteps(type),
      currentStep: null,
      createdAt: now,
      updatedAt: now,
    };

    this.workflows.set(workflow.id, workflow);
    this.taskIndex.set(input.taskId, workflow.id);
    this.log.info({ workflowId: workflow.id, type, taskId: input.taskId, projectId: input.projectId, stepCount: workflow.steps.length }, "Workflow created");

    return workflow;
  }

  /** Start the workflow by activating its first step. */
  async start(workflowId: string): Promise<Workflow> {
    const workflow = this.getWorkflow(workflowId);

    if (workflow.status !== "pending") {
      throw new Error(
        `Cannot start workflow ${workflowId}: status is "${workflow.status}", expected "pending"`,
      );
    }

    const firstStep = workflow.steps[0];
    if (!firstStep) {
      throw new Error(`Workflow ${workflowId} has no steps`);
    }

    this.log.info({ workflowId, firstStep: firstStep.name }, "Starting workflow");
    await this.transitionStep(workflow, firstStep.name, "active");
    return workflow;
  }

  /** Complete the current step and advance to the next one. */
  async completeStep(
    workflowId: string,
    stepName: StepName,
    metadata?: Record<string, unknown>,
  ): Promise<Workflow> {
    const workflow = this.getWorkflow(workflowId);
    const step = this.getStepOrThrow(workflow, stepName);

    if (step.status !== "active") {
      throw new Error(
        `Cannot complete step "${stepName}": status is "${step.status}", expected "active"`,
      );
    }

    if (metadata) {
      step.metadata = { ...step.metadata, ...metadata };
    }

    this.log.info({ workflowId, stepName, taskId: workflow.taskId }, "Completing workflow step");
    await this.transitionStep(workflow, stepName, "completed");

    // Auto-advance to next step
    const nextStepName = findNextStep(workflow.steps);
    if (nextStepName) {
      this.log.debug({ workflowId, nextStep: nextStepName }, "Auto-advancing to next step");
      await this.transitionStep(workflow, nextStepName, "active");
    } else {
      this.log.debug({ workflowId }, "No next step — workflow may be complete");
    }

    return workflow;
  }

  /** Skip a step (only valid for pending steps). */
  async skipStep(
    workflowId: string,
    stepName: StepName,
  ): Promise<Workflow> {
    const workflow = this.getWorkflow(workflowId);
    const step = this.getStepOrThrow(workflow, stepName);

    if (step.status !== "pending") {
      throw new Error(
        `Cannot skip step "${stepName}": status is "${step.status}", expected "pending"`,
      );
    }

    this.log.info({ workflowId, stepName, taskId: workflow.taskId }, "Skipping workflow step");
    await this.transitionStep(workflow, stepName, "skipped");
    return workflow;
  }

  /** Mark a step as failed. */
  async failStep(
    workflowId: string,
    stepName: StepName,
    metadata?: Record<string, unknown>,
  ): Promise<Workflow> {
    const workflow = this.getWorkflow(workflowId);
    const step = this.getStepOrThrow(workflow, stepName);

    if (step.status !== "active") {
      throw new Error(
        `Cannot fail step "${stepName}": status is "${step.status}", expected "active"`,
      );
    }

    if (metadata) {
      step.metadata = { ...step.metadata, ...metadata };
    }

    this.log.warn({ workflowId, stepName, taskId: workflow.taskId }, "Workflow step failed");
    await this.transitionStep(workflow, stepName, "failed");
    return workflow;
  }

  /** Retry a failed step by transitioning it back to active. */
  async retryStep(
    workflowId: string,
    stepName: StepName,
  ): Promise<Workflow> {
    const workflow = this.getWorkflow(workflowId);
    const step = this.getStepOrThrow(workflow, stepName);

    if (step.status !== "failed") {
      throw new Error(
        `Cannot retry step "${stepName}": status is "${step.status}", expected "failed"`,
      );
    }

    this.log.info({ workflowId, stepName, taskId: workflow.taskId }, "Retrying failed workflow step");
    await this.transitionStep(workflow, stepName, "active");
    return workflow;
  }

  /** Cancel a workflow. */
  async cancel(workflowId: string): Promise<Workflow> {
    const workflow = this.getWorkflow(workflowId);

    if (workflow.status === "completed" || workflow.status === "cancelled") {
      throw new Error(
        `Cannot cancel workflow ${workflowId}: status is "${workflow.status}"`,
      );
    }

    const oldStatus = workflow.status;
    workflow.status = "cancelled";
    workflow.currentStep = null;
    workflow.updatedAt = new Date().toISOString();

    this.log.info({ workflowId, taskId: workflow.taskId, from: oldStatus, to: "cancelled" }, "Workflow cancelled");
    await this.emitStatusChange(workflow, oldStatus, "cancelled");
    return workflow;
  }

  /** Get a workflow by ID. */
  get(workflowId: string): Workflow | undefined {
    return this.workflows.get(workflowId);
  }

  /** Get a workflow by task ID. */
  getByTaskId(taskId: string): Workflow | undefined {
    const id = this.taskIndex.get(taskId);
    return id ? this.workflows.get(id) : undefined;
  }

  /** List all workflows, optionally filtered by status. */
  list(status?: WorkflowStatus): Workflow[] {
    const all = [...this.workflows.values()];
    return status ? all.filter((w) => w.status === status) : all;
  }

  /** Remove a workflow from the in-memory store. */
  remove(workflowId: string): boolean {
    const workflow = this.workflows.get(workflowId);
    if (!workflow) return false;
    this.taskIndex.delete(workflow.taskId);
    return this.workflows.delete(workflowId);
  }

  // --- Internal helpers ---

  private getWorkflow(workflowId: string): Workflow {
    const workflow = this.workflows.get(workflowId);
    if (!workflow) {
      throw new Error(`Workflow "${workflowId}" not found`);
    }
    return workflow;
  }

  private getStepOrThrow(workflow: Workflow, stepName: StepName): WorkflowStep {
    const step = getStep(workflow.steps, stepName);
    if (!step) {
      throw new Error(
        `Step "${stepName}" not found in workflow "${workflow.id}" (type: ${workflow.type})`,
      );
    }
    return step;
  }

  private async transitionStep(
    workflow: Workflow,
    stepName: StepName,
    toStatus: StepStatus,
  ): Promise<void> {
    const step = this.getStepOrThrow(workflow, stepName);
    const fromStatus = step.status;

    if (!isValidStepTransition(fromStatus, toStatus)) {
      this.log.error({ workflowId: workflow.id, stepName, from: fromStatus, to: toStatus }, "Invalid step transition attempted");
      throw new Error(
        `Invalid step transition for "${stepName}": "${fromStatus}" → "${toStatus}"`,
      );
    }
    this.log.debug({ workflowId: workflow.id, stepName, from: fromStatus, to: toStatus, taskId: workflow.taskId }, "Step transition");

    const now = new Date().toISOString();
    step.status = toStatus;

    if (toStatus === "active") {
      step.enteredAt = now;
      workflow.currentStep = stepName;
    }
    if (toStatus === "completed" || toStatus === "skipped") {
      step.completedAt = now;
    }

    // Derive and update overall workflow status
    const oldWorkflowStatus = workflow.status;
    const newWorkflowStatus = deriveWorkflowStatus(workflow.steps);
    workflow.status = newWorkflowStatus;
    workflow.updatedAt = now;

    // Emit step transition via task.status_changed
    await this.bus.emit("task.status_changed", {
      taskId: workflow.taskId,
      from: `${stepName}:${fromStatus}`,
      to: `${stepName}:${toStatus}`,
    });

    // Emit workflow-level status change if it changed
    if (oldWorkflowStatus !== newWorkflowStatus) {
      this.log.info({ workflowId: workflow.id, from: oldWorkflowStatus, to: newWorkflowStatus, taskId: workflow.taskId }, "Workflow status changed");
      await this.emitStatusChange(workflow, oldWorkflowStatus, newWorkflowStatus);
    }
  }

  private async emitStatusChange(
    workflow: Workflow,
    from: WorkflowStatus,
    to: WorkflowStatus,
  ): Promise<void> {
    await this.bus.emit("notification.send", {
      notification: {
        type: to === "failed" ? "warning" : "info",
        title: `Workflow ${to}`,
        body: `Workflow for task ${workflow.taskId} transitioned from "${from}" to "${to}"`,
        metadata: {
          workflowId: workflow.id,
          workflowType: workflow.type,
          taskId: workflow.taskId,
          projectId: workflow.projectId,
          from,
          to,
        },
      },
    });
  }
}
