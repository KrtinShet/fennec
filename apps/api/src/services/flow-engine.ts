import { eq, and, lte } from "drizzle-orm";
import {
  automation,
  flow,
  flowRun,
  flowRunStep,
  flowApproval,
  thread,
  threadMessage,
  task,
  project,
} from "@fennec/db";
import type { DB } from "../lib/db";

// ─── Types ──────────────────────────────────────────────────────────────────

interface FlowNode {
  id: string;
  type: string;
  data: Record<string, unknown>;
}

interface FlowEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
}

interface FlowDefinition {
  nodes: FlowNode[];
  edges: FlowEdge[];
}

// ─── Errors ─────────────────────────────────────────────────────────────────

import { AppError } from "../lib/errors";

export class FlowPausedError extends AppError {
  constructor(
    public flowRunId: string,
    public stepId: string,
    public approvalId: string,
  ) {
    super(425, `Flow paused at approval gate (step ${stepId})`, "FLOW_PAUSED");
    this.name = "FlowPausedError";
  }
}

class StepTimeoutError extends AppError {
  constructor(nodeId: string, timeoutMs: number) {
    super(408, `Step ${nodeId} timed out after ${timeoutMs}ms`, "STEP_TIMEOUT");
    this.name = "StepTimeoutError";
  }
}

class FlowTimeoutError extends AppError {
  constructor(flowId: string, timeoutMs: number) {
    super(408, `Flow ${flowId} timed out after ${timeoutMs}ms`, "FLOW_TIMEOUT");
    this.name = "FlowTimeoutError";
  }
}

// ─── Constants ──────────────────────────────────────────────────────────────

const DEFAULT_STEP_TIMEOUT_MS = 60_000;
const DEFAULT_FLOW_TIMEOUT_MS = 300_000;
const MAX_RETRIES = 3;

// ─── Execute Flow ───────────────────────────────────────────────────────────

export async function executeFlow({
  db,
  flowId,
  triggeredBy,
  input,
}: {
  db: DB;
  flowId: string;
  triggeredBy: string;
  input?: Record<string, unknown>;
}) {
  const [flowRow] = await db.select().from(flow).where(eq(flow.id, flowId));

  if (!flowRow) throw new Error(`Flow ${flowId} not found`);

  const definition = flowRow.config as FlowDefinition | null;
  if (!definition?.nodes?.length) {
    throw new Error(`Flow ${flowId} has no definition`);
  }

  // Create flow run
  const [run] = await db
    .insert(flowRun)
    .values({
      flowId,
      status: "running",
      input: { triggeredBy, ...input },
      startedAt: new Date(),
    })
    .returning();

  const flowTimeoutMs = DEFAULT_FLOW_TIMEOUT_MS;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  try {
    // Find trigger node (entry point)
    const triggerNode = definition.nodes.find(
      (n) => n.type === "trigger" || n.type === "cron" || n.type === "manual",
    );
    const startNodeId = triggerNode?.id ?? definition.nodes[0].id;

    // Execute with flow-level timeout
    const result = await Promise.race([
      executeNode({
        db,
        flowRunId: run.id,
        definition,
        nodeId: startNodeId,
        input: input ?? {},
      }),
      new Promise<never>((_, reject) => {
        timeoutId = setTimeout(
          () => reject(new FlowTimeoutError(flowId, flowTimeoutMs)),
          flowTimeoutMs,
        );
      }),
    ]);

    // Mark run as completed
    await db
      .update(flowRun)
      .set({ status: "completed", completedAt: new Date(), output: result })
      .where(eq(flowRun.id, run.id));

    return run;
  } catch (error) {
    // Approval gate pauses are not failures
    if (error instanceof FlowPausedError) {
      await db
        .update(flowRun)
        .set({ status: "pending_approval" })
        .where(eq(flowRun.id, run.id));
      return run;
    }

    // Mark run as failed
    await db
      .update(flowRun)
      .set({
        status: "failed",
        completedAt: new Date(),
        output: {
          error: error instanceof Error ? error.message : "Unknown error",
          errorType:
            error instanceof FlowTimeoutError ? "timeout" : "execution",
        },
      })
      .where(eq(flowRun.id, run.id));

    throw error;
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }
}

// ─── Resume Flow (after approval) ───────────────────────────────────────────

export async function resumeFlowAfterApproval({
  db,
  flowRunId,
}: {
  db: DB;
  flowRunId: string;
}) {
  // Get the flow run
  const [run] = await db
    .select()
    .from(flowRun)
    .where(eq(flowRun.id, flowRunId));
  if (!run) throw new Error(`FlowRun ${flowRunId} not found`);

  // Get the flow definition
  const [flowRow] = await db.select().from(flow).where(eq(flow.id, run.flowId));
  if (!flowRow) throw new Error(`Flow ${run.flowId} not found`);

  const definition = flowRow.config as FlowDefinition | null;
  if (!definition?.nodes?.length) {
    throw new Error(`Flow ${run.flowId} has no definition`);
  }

  // Find the paused step (the approval_gate step that caused the pause)
  const steps = await db
    .select()
    .from(flowRunStep)
    .where(eq(flowRunStep.flowRunId, flowRunId));

  const pausedStep = steps.find(
    (s) => s.nodeType === "approval_gate" && s.status === "completed",
  );
  if (!pausedStep) {
    throw new Error(`No approval gate step found for run ${flowRunId}`);
  }

  // Update run status back to running
  await db
    .update(flowRun)
    .set({ status: "running" })
    .where(eq(flowRun.id, flowRunId));

  try {
    // Find outgoing edges from the approval gate node
    const outEdges = definition.edges.filter(
      (e) => e.source === pausedStep.nodeId,
    );

    // Continue execution from the next nodes
    let lastOutput = (pausedStep.output as Record<string, unknown>) ?? {};
    const inputFromRun = (run.input as Record<string, unknown>) ?? {};

    for (const edge of outEdges) {
      lastOutput = await executeNode({
        db,
        flowRunId,
        definition,
        nodeId: edge.target,
        input: { ...inputFromRun, ...lastOutput },
      });
    }

    // Mark as completed
    await db
      .update(flowRun)
      .set({ status: "completed", completedAt: new Date(), output: lastOutput })
      .where(eq(flowRun.id, flowRunId));

    return run;
  } catch (error) {
    if (error instanceof FlowPausedError) {
      await db
        .update(flowRun)
        .set({ status: "pending_approval" })
        .where(eq(flowRun.id, flowRunId));
      return run;
    }

    await db
      .update(flowRun)
      .set({
        status: "failed",
        completedAt: new Date(),
        output: {
          error: error instanceof Error ? error.message : "Unknown error",
        },
      })
      .where(eq(flowRun.id, flowRunId));

    throw error;
  }
}

// ─── Execute Node ───────────────────────────────────────────────────────────

async function executeNode({
  db,
  flowRunId,
  definition,
  nodeId,
  input,
}: {
  db: DB;
  flowRunId: string;
  definition: FlowDefinition;
  nodeId: string;
  input: Record<string, unknown>;
}): Promise<Record<string, unknown>> {
  const node = definition.nodes.find((n) => n.id === nodeId);
  if (!node) return {};

  // Create step record
  const [step] = await db
    .insert(flowRunStep)
    .values({
      flowRunId,
      nodeId: node.id,
      nodeName: (node.data.label as string) ?? node.type,
      nodeType: node.type,
      status: "running",
      input,
      startedAt: new Date(),
    })
    .returning();

  try {
    const output = await dispatchWithRetryAndTimeout(db, node, input);

    // Approval gate: pause the flow
    if (node.type === "approval_gate") {
      const [approval] = await db
        .insert(flowApproval)
        .values({
          flowRunId,
          status: "pending",
        })
        .returning();

      await db
        .update(flowRunStep)
        .set({ status: "completed", output, completedAt: new Date() })
        .where(eq(flowRunStep.id, step.id));

      throw new FlowPausedError(flowRunId, step.id, approval.id);
    }

    // Mark step as completed
    await db
      .update(flowRunStep)
      .set({ status: "completed", output, completedAt: new Date() })
      .where(eq(flowRunStep.id, step.id));

    // Find next nodes via edges
    const outEdges = definition.edges.filter((e) => e.source === nodeId);

    // For condition nodes, follow the correct branch
    if (node.type === "condition") {
      const conditionResult = output.result as boolean;
      const branchHandle = conditionResult ? "true" : "false";
      const branchEdge = outEdges.find((e) => e.sourceHandle === branchHandle);
      if (branchEdge) {
        return executeNode({
          db,
          flowRunId,
          definition,
          nodeId: branchEdge.target,
          input: { ...input, ...output },
        });
      }
      return output;
    }

    // For action/trigger nodes, follow all edges sequentially
    let lastOutput = output;
    for (const edge of outEdges) {
      lastOutput = await executeNode({
        db,
        flowRunId,
        definition,
        nodeId: edge.target,
        input: { ...input, ...lastOutput },
      });
    }

    return lastOutput;
  } catch (error) {
    // Re-throw FlowPausedError without marking as failed
    if (error instanceof FlowPausedError) throw error;

    await db
      .update(flowRunStep)
      .set({
        status: "failed",
        error: error instanceof Error ? error.message : "Unknown error",
        completedAt: new Date(),
      })
      .where(eq(flowRunStep.id, step.id));

    throw error;
  }
}

// ─── Dispatch with Retry + Timeout ──────────────────────────────────────────

async function dispatchWithRetryAndTimeout(
  db: DB,
  node: FlowNode,
  input: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const timeoutMs = (node.data.timeoutMs as number) ?? DEFAULT_STEP_TIMEOUT_MS;
  const maxRetries = Math.min((node.data.retries as number) ?? 0, MAX_RETRIES);

  let lastError: Error | undefined;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const result = await Promise.race([
        dispatchAction(db, node, input),
        new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new StepTimeoutError(node.id, timeoutMs)),
            timeoutMs,
          ),
        ),
      ]);
      return result;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      if (attempt < maxRetries) {
        // Exponential backoff: 1s, 2s, 4s
        await new Promise((resolve) =>
          setTimeout(resolve, 1000 * Math.pow(2, attempt)),
        );
      }
    }
  }

  throw lastError ?? new Error(`Step ${node.id} failed after retries`);
}

// ─── Dispatch Action ────────────────────────────────────────────────────────

async function dispatchAction(
  db: DB,
  node: FlowNode,
  input: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  switch (node.type) {
    case "trigger":
    case "cron":
    case "manual":
      return { triggered: true, timestamp: new Date().toISOString() };

    case "ai_step": {
      const promptTemplate =
        (node.data.promptTemplate as string) ?? "No prompt template provided";
      // Replace {{variable}} placeholders with values from input
      const processedPrompt = promptTemplate.replace(
        /\{\{(\w+)\}\}/g,
        (_, key: string) => {
          const value = input[key];
          if (value === undefined || value === null) return `{{${key}}}`;
          return typeof value === "string" ? value : JSON.stringify(value);
        },
      );

      return {
        action: "ai_step",
        output: processedPrompt,
        model: "stub",
      };
    }

    case "create_thread": {
      const projectId = node.data.projectId as string;
      const message =
        (node.data.message as string) ?? "Automated thread from flow";

      // Resolve workspaceId from the project record
      let workspaceId = input.workspaceId as string | undefined;
      if (!workspaceId && projectId) {
        const [projectRow] = await db
          .select({ workspaceId: project.workspaceId })
          .from(project)
          .where(eq(project.id, projectId))
          .limit(1);
        workspaceId = projectRow?.workspaceId;
      }

      if (!workspaceId) {
        throw new Error(
          `Cannot create thread: no workspaceId found for project ${projectId}`,
        );
      }

      const [newThread] = await db
        .insert(thread)
        .values({
          title: message.slice(0, 100),
          projectId,
          workspaceId,
          status: "active",
        })
        .returning();

      // Insert the initial message
      await db.insert(threadMessage).values({
        threadId: newThread.id,
        role: "user",
        content: message,
        source: "system",
      });

      return {
        action: "create_thread",
        threadId: newThread.id,
        dispatched: true,
      };
    }

    case "run_task": {
      const taskTitle = (node.data.title as string) ?? "Flow-triggered task";
      const taskDescription = (node.data.description as string) ?? "";
      const workspaceId = input.workspaceId as string;
      const threadId = input.threadId as string | undefined;
      const projectId = input.projectId as string | undefined;

      const [newTask] = await db
        .insert(task)
        .values({
          title: taskTitle,
          description: taskDescription,
          status: "queued",
          priority: "medium",
          workspaceId,
          threadId: threadId ?? null,
          projectId: projectId ?? null,
        })
        .returning();

      return {
        action: "run_task",
        taskId: newTask.id,
        dispatched: true,
      };
    }

    case "send_notification": {
      const channel = (node.data.channel as string) ?? "default";
      const notifMessage = (node.data.message as string) ?? "Flow notification";
      const userId = input.userId as string | undefined;

      if (userId) {
        try {
          const { getChannelManager } = await import("../lib/realtime");
          const { broadcastNotification } = await import("@fennec/realtime");
          const channelManager = getChannelManager();
          broadcastNotification(channelManager, userId, {
            title: "Flow Notification",
            message: notifMessage,
            level: "info",
            metadata: { channel, source: "flow" },
          });
        } catch {
          // Realtime not available — notification still "sent" for flow purposes
        }
      }

      return {
        action: "send_notification",
        channel,
        message: notifMessage,
        dispatched: true,
      };
    }

    case "condition":
      // Evaluate simple conditions
      return evaluateCondition(node.data, input);

    case "approval_gate":
      // Marker output — actual pause logic is in executeNode
      return { action: "approval_gate", paused: true, requiresApproval: true };

    default:
      return { skipped: true, reason: `Unknown node type: ${node.type}` };
  }
}

// ─── Condition Evaluator ────────────────────────────────────────────────────

function evaluateCondition(
  config: Record<string, unknown>,
  input: Record<string, unknown>,
): Record<string, unknown> {
  const conditionType = config.conditionType as string;

  switch (conditionType) {
    case "status_check": {
      const expectedStatus = config.expectedStatus as string;
      const actualStatus = input.status as string;
      return { result: actualStatus === expectedStatus };
    }
    case "output_contains": {
      const searchText = config.searchText as string | undefined;
      if (!searchText) return { result: false };
      const output = JSON.stringify(input);
      return { result: output.includes(searchText) };
    }
    case "cost_threshold": {
      const threshold = config.threshold as number;
      const cost = (input.cost as number) ?? 0;
      return { result: cost <= threshold };
    }
    default:
      return { result: true };
  }
}

// ─── Cron Helper ────────────────────────────────────────────────────────────

/**
 * Calculate the next run time from a cron expression.
 * Supports standard 5-field cron: minute hour day-of-month month day-of-week
 * Supports simple patterns: *, numbers, and step values (e.g., *​/5)
 */
export function calculateNextRun(cronExpression: string): Date {
  const parts = cronExpression.trim().split(/\s+/);
  if (parts.length !== 5) {
    throw new Error(
      `Invalid cron expression: expected 5 fields, got ${parts.length}`,
    );
  }

  const [minExpr, hourExpr, domExpr, monthExpr, dowExpr] = parts;

  const now = new Date();
  // Start checking from the next minute
  const candidate = new Date(now);
  candidate.setSeconds(0, 0);
  candidate.setMinutes(candidate.getMinutes() + 1);

  // Search up to 366 days ahead
  const maxIterations = 366 * 24 * 60;
  for (let i = 0; i < maxIterations; i++) {
    if (
      matchesCronField(minExpr, candidate.getMinutes(), 0, 59) &&
      matchesCronField(hourExpr, candidate.getHours(), 0, 23) &&
      matchesCronField(domExpr, candidate.getDate(), 1, 31) &&
      matchesCronField(monthExpr, candidate.getMonth() + 1, 1, 12) &&
      matchesCronField(dowExpr, candidate.getDay(), 0, 6)
    ) {
      return candidate;
    }
    candidate.setMinutes(candidate.getMinutes() + 1);
  }

  // Fallback: 24 hours from now
  return new Date(now.getTime() + 24 * 60 * 60 * 1000);
}

function matchesCronField(
  expr: string,
  value: number,
  min: number,
  max: number,
): boolean {
  if (expr === "*") return true;

  // Step: */N
  if (expr.startsWith("*/")) {
    const step = parseInt(expr.slice(2), 10);
    if (isNaN(step) || step <= 0) return false;
    return (value - min) % step === 0;
  }

  // Comma-separated values: 1,5,10
  if (expr.includes(",")) {
    const values = expr.split(",").map((v) => parseInt(v.trim(), 10));
    return values.includes(value);
  }

  // Range: 1-5
  if (expr.includes("-")) {
    const [start, end] = expr.split("-").map((v) => parseInt(v.trim(), 10));
    if (isNaN(start!) || isNaN(end!)) return false;
    return value >= start! && value <= end!;
  }

  // Exact value
  const exact = parseInt(expr, 10);
  return !isNaN(exact) && value === exact;
}

// ─── Process Due Automations ────────────────────────────────────────────────

export async function processDueAutomations({ db }: { db: DB }) {
  const now = new Date();

  const dueAutomations = await db
    .select()
    .from(automation)
    .where(and(eq(automation.enabled, true), lte(automation.nextRunAt, now)));

  const results = [];

  for (const auto of dueAutomations) {
    try {
      const triggerConfig = auto.triggerConfig as Record<string, unknown>;
      const actionConfig = auto.actionConfig as Record<string, unknown>;
      const cronExpression = (triggerConfig.schedule as string) ?? null;

      // Calculate next run time from cron expression
      const nextRunAt = cronExpression
        ? calculateNextRun(cronExpression)
        : null;

      // Update lastRunAt and nextRunAt
      await db
        .update(automation)
        .set({
          lastRunAt: now,
          nextRunAt,
        })
        .where(eq(automation.id, auto.id));

      // If the automation has a linked flowId, execute it
      const flowId = actionConfig.flowId as string | undefined;
      if (flowId) {
        await executeFlow({
          db,
          flowId,
          triggeredBy: `automation:${auto.id}`,
          input: {
            workspaceId: auto.workspaceId,
            automationId: auto.id,
            ...actionConfig,
          },
        });
      }

      results.push({ automationId: auto.id, status: "executed" });
    } catch (error) {
      results.push({
        automationId: auto.id,
        status: "failed",
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  return results;
}
