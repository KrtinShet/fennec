import { eq } from "drizzle-orm";
import { costEvent, thread } from "@fennec/db";
import type { DB } from "../lib/db";
import type { JobPayload } from "../job-runner";

// ─── Types ──────────────────────────────────────────────────────────────

export interface CalculateCostPayload {
  executionId: string;
  threadId: string;
  workspaceId: string;
  inputTokens: number;
  outputTokens: number;
  model: string;
  costUsd?: number;
  metadata?: Record<string, unknown>;
  timestamp?: string;
}

// ─── Model Pricing (USD per 1M tokens) ─────────────────────────────────

const MODEL_PRICING: Record<string, { input: number; output: number }> = {
  sonnet: { input: 3.0, output: 15.0 },
  "claude-sonnet-4-6": { input: 3.0, output: 15.0 },
  opus: { input: 15.0, output: 75.0 },
  "claude-opus-4-6": { input: 15.0, output: 75.0 },
  haiku: { input: 1.0, output: 5.0 },
  "claude-haiku-4-5-20251001": { input: 1.0, output: 5.0 },
};

function calculateCostUsd(
  model: string,
  inputTokens: number,
  outputTokens: number,
): number {
  const pricing = MODEL_PRICING[model] ?? MODEL_PRICING["sonnet"]!;
  const inputCost = (inputTokens / 1_000_000) * pricing.input;
  const outputCost = (outputTokens / 1_000_000) * pricing.output;
  return inputCost + outputCost;
}

// ─── Job Handler ────────────────────────────────────────────────────────

/**
 * Handle a calculate_cost job from pg NOTIFY.
 *
 * Inserts a cost_event record and updates workspace cost totals.
 */
export function createCostCalculatorHandler(db: DB) {
  return async (payload: JobPayload): Promise<void> => {
    const p = payload as unknown as CalculateCostPayload;

    // Calculate cost from token counts if not provided
    const amountUsd =
      p.costUsd ?? calculateCostUsd(p.model, p.inputTokens, p.outputTokens);

    // Look up thread to get projectId
    const [threadRow] = await db
      .select({
        projectId: thread.projectId,
      })
      .from(thread)
      .where(eq(thread.id, p.threadId));

    const projectId = threadRow?.projectId;
    if (!projectId) {
      console.warn(
        `[cost-calculator] Thread ${p.threadId} has no project, skipping cost event`,
      );
      return;
    }

    // Insert cost event (amountUsd is numeric/string in Drizzle)
    await db.insert(costEvent).values({
      workspaceId: p.workspaceId,
      projectId,
      threadId: p.threadId,
      taskId: p.executionId ?? null,
      type: "worker",
      model: p.model ?? null,
      inputTokens: p.inputTokens ?? 0,
      outputTokens: p.outputTokens ?? 0,
      amountUsd: amountUsd.toFixed(6),
      metadata: p.metadata ?? null,
    });

    console.log(
      `[cost-calculator] Recorded cost event: $${amountUsd.toFixed(4)} for thread ${p.threadId} (model=${p.model}, in=${p.inputTokens}, out=${p.outputTokens})`,
    );
  };
}
