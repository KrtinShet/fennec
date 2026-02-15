import Anthropic from "@anthropic-ai/sdk";
import { eq, and, inArray } from "drizzle-orm";
import { task, threadMessage } from "@fennec/db";
// Re-defined locally to avoid @fennec/types module resolution issue in monorepo.
// Canonical types are in packages/types/src/brain.ts.
type TaskProposalStatus = "proposed" | "approved" | "dismissed";

interface TaskProposal {
  id: string;
  title: string;
  description: string;
  dependencies: string[];
  acceptanceCriteria: string[];
  estimatedCost: number;
  suggestedModel: string;
  status: TaskProposalStatus;
}

interface TaskReviewResult {
  taskId: string;
  passed: boolean;
  feedback: string;
  criteriaResults: Array<{
    criterion: string;
    met: boolean;
    notes: string;
  }>;
}
import type { DB } from "../lib/db";
import {
  buildMissionDecompositionPrompt,
  buildTaskReviewPrompt,
  type MissionDecompositionInput,
} from "../prompts/mission-decomposition";

// ─── Mission Decomposition ──────────────────────────────────────────────────

/**
 * Decompose a high-level mission into executable TaskProposals.
 * Calls the AI model and parses structured output.
 */
export async function decomposeMission({
  db,
  threadId,
  mission,
  projectContext,
  repoStructure,
  techStack,
  depth,
}: {
  db: DB;
  threadId: string;
  mission: string;
  projectContext?: string;
  repoStructure?: string;
  techStack?: string;
  depth?: "shallow" | "deep";
}): Promise<TaskProposal[]> {
  if (!mission.trim()) {
    console.warn("[brain-agent] Empty mission, returning empty proposals");
    return [];
  }

  console.log(
    `[brain-agent] Decomposing mission for thread ${threadId}: "${mission.slice(0, 100)}"`,
  );

  const prompt = buildMissionDecompositionPrompt({
    mission,
    projectContext,
    repoStructure,
    techStack,
    depth,
  });

  // TODO: Replace with actual AI model call when LLM service is wired up.
  // For now, this is a placeholder that expects the prompt to be sent to the model externally.
  const rawOutput = await callModel(prompt);
  const proposals = parseProposals(rawOutput);

  if (proposals.length === 0) {
    console.warn("[brain-agent] No valid proposals generated");
    return [];
  }

  // Validate DAG (no circular dependencies)
  if (!isAcyclicGraph(proposals)) {
    console.error("[brain-agent] Circular dependency detected in proposals");
    // Remove all dependencies to make it safe
    for (const p of proposals) {
      p.dependencies = [];
    }
  }

  console.log(`[brain-agent] Generated ${proposals.length} task proposals`);

  return proposals;
}

/**
 * Insert task proposals as a structured message in the thread.
 */
export async function insertProposalMessage({
  db,
  threadId,
  proposals,
}: {
  db: DB;
  threadId: string;
  proposals: TaskProposal[];
}): Promise<void> {
  const content = JSON.stringify({
    type: "task_proposal",
    proposals,
  });

  await db.insert(threadMessage).values({
    threadId,
    role: "assistant",
    content,
    metadata: { messageType: "task_proposal", proposalCount: proposals.length },
    source: "system",
  });

  console.log(
    `[brain-agent] Inserted ${proposals.length} proposals as message in thread ${threadId}`,
  );
}

/**
 * Convert approved proposals into task records.
 */
export async function approveProposals({
  db,
  threadId,
  workspaceId,
  projectId,
  proposals,
}: {
  db: DB;
  threadId: string;
  workspaceId: string;
  projectId: string;
  proposals: TaskProposal[];
}): Promise<Array<typeof task.$inferSelect>> {
  const approved = proposals.filter((p) => p.status === "approved");
  if (approved.length === 0) return [];

  // Map proposal IDs to task records
  const idMap = new Map<string, string>();
  const created: Array<typeof task.$inferSelect> = [];

  for (const proposal of approved) {
    const resolvedDeps = proposal.dependencies
      .map((depId) => idMap.get(depId))
      .filter((id): id is string => id !== undefined);

    const [row] = await db
      .insert(task)
      .values({
        title: proposal.title,
        description: proposal.description,
        status: "queued",
        priority: "medium",
        workspaceId,
        threadId,
        projectId,
        agentModel: proposal.suggestedModel,
        acceptanceCriteria: proposal.acceptanceCriteria.join("\n"),
        dependencies: resolvedDeps,
        costEstimate: String(proposal.estimatedCost),
      })
      .returning();

    idMap.set(proposal.id, row.id);
    created.push(row);
  }

  console.log(
    `[brain-agent] Created ${created.length} tasks from approved proposals`,
  );

  return created;
}

// ─── Task Review ────────────────────────────────────────────────────────────

/**
 * Review a completed task's output against its acceptance criteria.
 */
export async function reviewTaskOutput({
  db,
  taskId,
  agentOutput,
}: {
  db: DB;
  taskId: string;
  agentOutput: string;
}): Promise<TaskReviewResult> {
  const [taskRow] = await db
    .select()
    .from(task)
    .where(eq(task.id, taskId))
    .limit(1);

  if (!taskRow) {
    throw new Error(`Task ${taskId} not found`);
  }

  const criteria = taskRow.acceptanceCriteria
    ? taskRow.acceptanceCriteria.split("\n").filter(Boolean)
    : [];

  const prompt = buildTaskReviewPrompt(
    taskRow.title,
    taskRow.description ?? "",
    criteria,
    agentOutput,
  );

  const rawOutput = await callModel(prompt);

  try {
    const result = JSON.parse(extractJson(rawOutput)) as TaskReviewResult;
    result.taskId = taskId;

    if (result.passed) {
      await db
        .update(task)
        .set({ status: "completed" })
        .where(eq(task.id, taskId));
      console.log(`[brain-agent] Task ${taskId} passed review`);
    } else {
      console.log(
        `[brain-agent] Task ${taskId} failed review: ${result.feedback}`,
      );
    }

    // Insert review as thread message
    if (taskRow.threadId) {
      await db.insert(threadMessage).values({
        threadId: taskRow.threadId,
        role: "assistant",
        content: JSON.stringify({ type: "task_review", review: result }),
        metadata: { messageType: "task_review", taskId },
        source: "system",
      });
    }

    return result;
  } catch {
    console.error("[brain-agent] Failed to parse review output");
    return {
      taskId,
      passed: false,
      feedback: "Review could not be completed — output parsing failed",
      criteriaResults: [],
    };
  }
}

// ─── Dependency Resolution ──────────────────────────────────────────────────

/**
 * Find all tasks in a workspace that are dispatchable
 * (queued and all dependencies completed).
 */
export async function getDispatchableTasks({
  db,
  workspaceId,
}: {
  db: DB;
  workspaceId: string;
}): Promise<Array<typeof task.$inferSelect>> {
  const queuedTasks = await db
    .select()
    .from(task)
    .where(and(eq(task.workspaceId, workspaceId), eq(task.status, "queued")));

  const dispatchable: Array<typeof task.$inferSelect> = [];

  for (const t of queuedTasks) {
    const deps = (t.dependencies as string[] | null) ?? [];
    if (deps.length === 0) {
      dispatchable.push(t);
      continue;
    }

    // Check if all dependencies are completed
    const blockers = await db
      .select({ id: task.id, status: task.status })
      .from(task)
      .where(inArray(task.id, deps));

    const allComplete = blockers.every((b) => b.status === "completed");
    if (allComplete) {
      dispatchable.push(t);
    }
  }

  return dispatchable;
}

/**
 * After a task completes, find and return newly-unblocked tasks.
 */
export async function onTaskCompleted({
  db,
  completedTaskId,
  workspaceId,
}: {
  db: DB;
  completedTaskId: string;
  workspaceId: string;
}): Promise<Array<typeof task.$inferSelect>> {
  console.log(
    `[brain-agent] Task ${completedTaskId} completed, checking for unblocked tasks`,
  );
  return getDispatchableTasks({ db, workspaceId });
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function parseProposals(rawOutput: string): TaskProposal[] {
  try {
    const json = extractJson(rawOutput);
    const parsed = JSON.parse(json);

    if (!Array.isArray(parsed)) {
      console.error("[brain-agent] Model output is not an array");
      return [];
    }

    const results: TaskProposal[] = [];
    for (let index = 0; index < parsed.length; index++) {
      const item = parsed[index];
      if (!item.title || !item.description) continue;
      results.push({
        id: item.id ?? `task-${index + 1}`,
        title: String(item.title),
        description: String(item.description),
        dependencies: Array.isArray(item.dependencies)
          ? item.dependencies.map(String)
          : [],
        acceptanceCriteria: Array.isArray(item.acceptanceCriteria)
          ? item.acceptanceCriteria.map(String)
          : [],
        estimatedCost: Number(item.estimatedCost) || 0.1,
        suggestedModel: String(item.suggestedModel ?? "sonnet"),
        status: "proposed",
      });
    }
    return results;
  } catch (error) {
    console.error("[brain-agent] Failed to parse model output:", error);
    return [];
  }
}

function extractJson(text: string): string {
  // Try to extract JSON from markdown code blocks
  const codeBlockMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (codeBlockMatch) return codeBlockMatch[1].trim();

  // Try to find raw JSON array or object
  const jsonMatch = text.match(/(\[[\s\S]*\]|\{[\s\S]*\})/);
  if (jsonMatch) return jsonMatch[1];

  return text;
}

function isAcyclicGraph(proposals: TaskProposal[]): boolean {
  const ids = new Set(proposals.map((p) => p.id));
  const visited = new Set<string>();
  const visiting = new Set<string>();
  const adjList = new Map<string, string[]>();

  for (const p of proposals) {
    adjList.set(
      p.id,
      p.dependencies.filter((d) => ids.has(d)),
    );
  }

  function hasCycle(node: string): boolean {
    if (visiting.has(node)) return true;
    if (visited.has(node)) return false;

    visiting.add(node);
    for (const dep of adjList.get(node) ?? []) {
      if (hasCycle(dep)) return true;
    }
    visiting.delete(node);
    visited.add(node);
    return false;
  }

  for (const id of ids) {
    if (hasCycle(id)) return false;
  }
  return true;
}

/**
 * Call the Anthropic API to generate a response for the given prompt.
 * Creates a new client per call to respect env var changes at runtime.
 */
async function callModel(prompt: string): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error(
      "ANTHROPIC_API_KEY is not set. Configure it to enable brain agent features.",
    );
  }

  const client = new Anthropic({ apiKey });

  const response = await client.messages.create({
    model: process.env.BRAIN_AGENT_MODEL || "claude-sonnet-4-5-20250929",
    max_tokens: 4096,
    messages: [{ role: "user", content: prompt }],
  });

  const textBlock = response.content.find((b) => b.type === "text");
  if (!textBlock || textBlock.type !== "text") {
    throw new Error("No text content in model response");
  }

  return textBlock.text;
}
