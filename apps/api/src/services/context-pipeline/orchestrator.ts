// ---------------------------------------------------------------------------
// E42-S07 Pipeline Orchestrator
// ---------------------------------------------------------------------------
// Top-level entry point for context compilation. Coordinates:
//   1. Cache check (return early on hit)
//   2. Parallel source compilation (thread history, codebase, workspace)
//   3. Token budget enforcement across all assembled fragments
//   4. Cache store of the resulting ContextPacket
//   5. Full telemetry: per-stage timing, token breakdown, cache status
//
// Backward-compatible: exposes compilePipelineContext() with an opt-in flag
// so call sites can gradually migrate from the old compileContext().
// ---------------------------------------------------------------------------

import { randomUUID } from "node:crypto";
import type {
  ContextFragment,
  ContextPacket,
  ContextSource,
  ContextTelemetry,
  PipelineConfig,
  StageTiming,
} from "@fennec/types";
import { DEFAULT_PIPELINE_CONFIG } from "@fennec/types";
import type { DB } from "../../lib/db";
import { compileThreadHistory } from "./thread-history-compiler";
import { injectWorkspaceSettings } from "./workspace-settings-injector";
import { injectCodebaseSnippets } from "./codebase-snippet-injector";
import { enforceTokenBudget } from "./token-budget-enforcer";
import {
  ContextCache,
  generateCacheKey,
  type RedisClient,
} from "./context-cache";

// ─── Request/Response Types ──────────────────────────────────────────────────

export interface PipelineRequest {
  /** Thread (conversation) ID. */
  threadId: string;
  /** Workspace scoping all resources. */
  workspaceId: string;
  /** Optional project for project-specific overrides. */
  projectId?: string | null;
  /** Optional task ID influencing cache key and budget. */
  taskId?: string | null;
  /** Last task updated_at for cache invalidation. */
  taskUpdatedAt?: Date | null;
  /** Optional persona ID for workspace settings injection. */
  personaId?: string | null;
  /** Keywords extracted from the current prompt for codebase relevance. */
  keywords?: string[];
  /** Absolute path to sandbox repo root for codebase scanning. */
  sandboxPath?: string | null;
  /** Config overrides (merged with DEFAULT_PIPELINE_CONFIG). */
  config?: Partial<PipelineConfig>;
}

export interface PipelineResult {
  packet: ContextPacket;
  /** True when this result came from cache (no recompilation). */
  fromCache: boolean;
}

// ─── Orchestrator ────────────────────────────────────────────────────────────

export class ContextOrchestrator {
  private readonly cache: ContextCache | null;
  private readonly configVersion: string;

  constructor(
    private readonly db: DB,
    options?: {
      /** Pass a pre-built ContextCache for testing or DI. */
      cache?: ContextCache | null;
      /** Alternatively, pass a RedisClient and the orchestrator builds the cache. */
      redis?: RedisClient | null;
      /** Bump this string when DEFAULT_PIPELINE_CONFIG changes. */
      configVersion?: string;
    },
  ) {
    if (options?.cache !== undefined) {
      this.cache = options.cache;
    } else if (options?.redis) {
      this.cache = new ContextCache(options.redis);
    } else {
      this.cache = null;
    }
    this.configVersion = options?.configVersion ?? "1";
  }

  async compile(request: PipelineRequest): Promise<PipelineResult> {
    const startMs = Date.now();
    const config: PipelineConfig = {
      ...DEFAULT_PIPELINE_CONFIG,
      ...request.config,
      budgets: {
        ...DEFAULT_PIPELINE_CONFIG.budgets,
        ...request.config?.budgets,
      },
    };

    // ── Stage 1: Cache check ─────────────────────────────────────────────
    const cacheStageStart = Date.now();
    let cacheKey: string | null = null;

    if (this.cache && config.cache.enabled) {
      // We need the message count + latest ID for a proper cache key.
      // Use a lightweight DB query rather than running the full pipeline.
      const threadMeta = await getThreadMeta(this.db, request.threadId);
      cacheKey = generateCacheKey({
        threadId: request.threadId,
        messageCount: threadMeta.messageCount,
        latestMessageId: threadMeta.latestMessageId,
        taskId: request.taskId ?? undefined,
        taskUpdatedAt: request.taskUpdatedAt ?? undefined,
        configVersion: this.configVersion,
      });

      const cached = await this.cache.get(cacheKey);
      if (cached) {
        return { packet: cached, fromCache: true };
      }
    }
    const cacheCheckMs = Date.now() - cacheStageStart;

    // ── Stage 2: Parallel source compilation ────────────────────────────
    const gatherStart = Date.now();

    const budget = config.budgets;
    const availableTokens = budget.maxInputTokens - budget.outputTokenReserve;

    // Budget allocation per source:
    //   thread:    conversationHistory allocation
    //   codebase:  codebaseSnippets allocation
    //   workspace: identity + persona + skills + knowledge (remainder)
    const allocs = budget.sectionAllocations;
    const threadBudget = Math.floor(
      availableTokens * allocs.conversationHistory,
    );
    const codebaseBudget = Math.floor(
      availableTokens * allocs.codebaseSnippets,
    );
    const workspaceBudget = Math.floor(
      availableTokens *
        (allocs.identity + allocs.persona + allocs.skills + allocs.knowledge),
    );

    const [threadFragments, codebaseFragments, workspaceFragments] =
      await Promise.allSettled([
        compileThreadHistory(this.db, {
          threadId: request.threadId,
          workspaceId: request.workspaceId,
          tokenBudget: threadBudget,
          config,
        }),
        injectCodebaseSnippets({
          workspaceId: request.workspaceId,
          projectId: request.projectId ?? undefined,
          keywords: request.keywords ?? [],
          sandboxPath: request.sandboxPath ?? undefined,
          tokenBudget: codebaseBudget,
          config,
        }),
        injectWorkspaceSettings(this.db, {
          workspaceId: request.workspaceId,
          projectId: request.projectId,
          personaId: request.personaId,
          tokenBudget: workspaceBudget,
          config,
        }),
      ]);

    // Graceful degradation: use fragments from successful sources; log failures.
    const allFragments: ContextFragment[] = [];
    let sourceErrors: string[] = [];

    for (const [label, result] of [
      ["thread", threadFragments],
      ["codebase", codebaseFragments],
      ["workspace", workspaceFragments],
    ] as const) {
      if (result.status === "fulfilled") {
        allFragments.push(...result.value);
      } else {
        sourceErrors.push(`${label}: ${String(result.reason)}`);
        console.warn(`[orchestrator] source compilation failed`, {
          source: label,
          error: String(result.reason),
        });
      }
    }

    const gatherMs = Date.now() - gatherStart;
    const itemsGathered = allFragments.length;

    // ── Stage 3: Token budget enforcement ───────────────────────────────
    const budgetStart = Date.now();

    const { fragments: budgetedFragments, telemetry: budgetTelemetry } =
      await enforceTokenBudget(allFragments, budget, config);

    const budgetMs = Date.now() - budgetStart;
    const itemsIncluded = budgetedFragments.length;
    const itemsExcluded = itemsGathered - itemsIncluded;

    // ── Stage 4: Assemble ContextPacket ──────────────────────────────────
    const totalTokens = budgetedFragments.reduce(
      (sum, f) => sum + f.tokenCount,
      0,
    );
    const budgetUsed = totalTokens / availableTokens;

    // Token breakdown per source
    const tokenBreakdown: Record<ContextSource, number> = {
      conversation_history: 0,
      task_details: 0,
      workspace_identity: 0,
      persona: 0,
      skills: 0,
      knowledge_docs: 0,
      project_context: 0,
      sprint_context: 0,
      codebase_snippets: 0,
      mcp_tools: 0,
    };
    for (const f of budgetedFragments) {
      tokenBreakdown[f.source] = (tokenBreakdown[f.source] ?? 0) + f.tokenCount;
    }

    const totalMs = Date.now() - startMs;

    const stageDurations: StageTiming = {
      gather: gatherMs,
      rank: 0, // ranking is done inside thread-history-compiler
      compress: 0, // compression deferred to future story
      format: 0, // formatting deferred to future story
      budget: budgetMs,
    };

    const telemetry: ContextTelemetry = {
      totalDurationMs: totalMs,
      stageDurations,
      tokenBreakdown,
      cacheHit: false,
      cacheKey,
      itemsGathered,
      itemsIncluded,
      itemsExcluded,
      compressionRatio: itemsGathered > 0 ? itemsIncluded / itemsGathered : 1,
    };

    // Merge any telemetry fields from the budget enforcer
    if (budgetTelemetry.tokenBreakdown) {
      Object.assign(telemetry.tokenBreakdown, budgetTelemetry.tokenBreakdown);
    }

    const finalCacheKey = cacheKey ?? randomUUID();

    const packet: ContextPacket = {
      fragments: budgetedFragments,
      totalTokens,
      budgetUsed,
      cacheKey: finalCacheKey,
      compiledAt: new Date(),
      telemetry,
    };

    // ── Stage 5: Cache store ─────────────────────────────────────────────
    if (this.cache && config.cache.enabled && cacheKey) {
      await this.cache.set(cacheKey, packet, config.cache.compiledTtlSeconds);
    }

    return { packet, fromCache: false };
  }
}

// ─── Thread meta helper ──────────────────────────────────────────────────────

import { eq, count, desc } from "drizzle-orm";
import { threadMessage } from "@fennec/db";

async function getThreadMeta(
  db: DB,
  threadId: string,
): Promise<{ messageCount: number; latestMessageId: string }> {
  const [countResult] = await db
    .select({ count: count() })
    .from(threadMessage)
    .where(eq(threadMessage.threadId, threadId));

  const [latest] = await db
    .select({ id: threadMessage.id })
    .from(threadMessage)
    .where(eq(threadMessage.threadId, threadId))
    .orderBy(desc(threadMessage.createdAt))
    .limit(1);

  return {
    messageCount: countResult?.count ?? 0,
    latestMessageId: latest?.id ?? "none",
  };
}

// ─── Feature-flagged entry point ─────────────────────────────────────────────
//
// USE_NEW_PIPELINE env var gates the new orchestrator. When false (default),
// the call site falls through to the old compileContext(). This allows
// incremental migration without a flag day.

/**
 * Compile context using the new pipeline orchestrator.
 * Returns null if the feature flag is off, letting the caller fall back
 * to the legacy compileContext().
 */
export async function compilePipelineContext(
  db: DB,
  request: PipelineRequest,
  options?: {
    redis?: RedisClient | null;
    configVersion?: string;
  },
): Promise<PipelineResult | null> {
  if (process.env.USE_NEW_PIPELINE !== "true") {
    return null;
  }

  const orchestrator = new ContextOrchestrator(db, options);
  return orchestrator.compile(request);
}
