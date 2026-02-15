import { eq, and, lte } from "drizzle-orm";
import { automation, flow, flowRun, flowRunStep } from "@fennec/db";
import type { DB } from "../lib/db";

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

  try {
    // Find trigger node (entry point)
    const triggerNode = definition.nodes.find(
      (n) => n.type === "trigger" || n.type === "cron" || n.type === "manual",
    );
    const startNodeId = triggerNode?.id ?? definition.nodes[0].id;

    // Execute nodes in topological order following edges
    await executeNode({
      db,
      flowRunId: run.id,
      definition,
      nodeId: startNodeId,
      input: input ?? {},
    });

    // Mark run as completed
    await db
      .update(flowRun)
      .set({ status: "completed", completedAt: new Date() })
      .where(eq(flowRun.id, run.id));

    return run;
  } catch (error) {
    // Mark run as failed
    await db
      .update(flowRun)
      .set({
        status: "failed",
        completedAt: new Date(),
        output: {
          error: error instanceof Error ? error.message : "Unknown error",
        },
      })
      .where(eq(flowRun.id, run.id));

    throw error;
  }
}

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
    const output = await dispatchAction(node, input);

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

async function dispatchAction(
  node: FlowNode,
  input: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  switch (node.type) {
    case "trigger":
    case "cron":
    case "manual":
      return { triggered: true, timestamp: new Date().toISOString() };

    case "create_thread":
      // TODO: Wire to thread creation service
      return {
        action: "create_thread",
        projectId: node.data.projectId,
        repositoryId: node.data.repositoryId,
        message: node.data.message,
        dispatched: true,
      };

    case "run_task":
      // TODO: Wire to task execution service
      return {
        action: "run_task",
        taskTemplateId: node.data.taskTemplateId,
        dispatched: true,
      };

    case "send_notification":
      // TODO: Wire to notification service
      return {
        action: "send_notification",
        channel: node.data.channel,
        message: node.data.message,
        dispatched: true,
      };

    case "condition":
      // Evaluate simple conditions
      return evaluateCondition(node.data, input);

    case "approval_gate":
      // TODO: Pause execution and create approval record
      return { action: "approval_gate", paused: true };

    default:
      return { skipped: true, reason: `Unknown node type: ${node.type}` };
  }
}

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
      const searchText = config.searchText as string;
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

// Cron scheduler: finds automations due to run
export async function processDueAutomations({ db }: { db: DB }) {
  const now = new Date();

  const dueAutomations = await db
    .select()
    .from(automation)
    .where(and(eq(automation.enabled, true), lte(automation.nextRunAt, now)));

  const results = [];

  for (const auto of dueAutomations) {
    try {
      // Update lastRunAt
      await db
        .update(automation)
        .set({
          lastRunAt: now,
          // nextRunAt should be recalculated from cron expression
          // For now, clear it so it doesn't re-trigger immediately
          nextRunAt: null,
        })
        .where(eq(automation.id, auto.id));

      // Execute the automation's action
      // TODO: Create a thread/task/notification based on actionType + actionConfig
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
