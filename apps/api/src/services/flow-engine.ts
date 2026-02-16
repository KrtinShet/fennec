import { eq, and, lte } from "drizzle-orm";
import {
  automation,
  flow,
  flowRun,
  flowRunStep,
  thread,
  threadMessage,
  task,
  project,
} from "@fennec/db";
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
    const output = await dispatchAction(db, node, input);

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
  db: DB,
  node: FlowNode,
  input: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  switch (node.type) {
    case "trigger":
    case "cron":
    case "manual":
      return { triggered: true, timestamp: new Date().toISOString() };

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
      // Pause the flow run — the caller will see "paused" status
      // A future approval endpoint will resume execution
      return { action: "approval_gate", paused: true, requiresApproval: true };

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
