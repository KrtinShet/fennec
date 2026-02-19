import { eq, asc } from "drizzle-orm";
import { threadMessage } from "@fennec/db";
import type { DB } from "../../lib/db";
import type { ContextFragment, PipelineConfig } from "@fennec/types";
import { DEFAULT_PIPELINE_CONFIG } from "@fennec/types";

// ─── Constants ──────────────────────────────────────────────────────────

const CHARS_PER_TOKEN = 4;

/** Number of most-recent messages that always receive max recency score. */
const RECENT_MESSAGE_COUNT = 5;

/** Floor score for the oldest messages (exponential decay never goes below). */
const DECAY_FLOOR = 0.05;

/** Default half-life in number of messages for exponential decay. */
const DEFAULT_DECAY_HALF_LIFE = 20;

/** Roles considered "system-internal" and excluded from context. */
const EXCLUDED_SOURCES = new Set(["system"]);

// ─── Token helpers ──────────────────────────────────────────────────────

function estimateTokens(text: string): number {
  return Math.ceil(text.length / CHARS_PER_TOKEN);
}

// ─── Scoring ────────────────────────────────────────────────────────────

export interface RecencyConfig {
  /** Number of recent messages that always get max score. */
  recentCount: number;
  /** Half-life for exponential decay (in number of messages). */
  halfLife: number;
  /** Minimum recency score. */
  floor: number;
}

const DEFAULT_RECENCY_CONFIG: RecencyConfig = {
  recentCount: RECENT_MESSAGE_COUNT,
  halfLife: DEFAULT_DECAY_HALF_LIFE,
  floor: DECAY_FLOOR,
};

/**
 * Recency score: messages within the most recent `recentCount` get 1.0.
 * Older messages decay exponentially from the boundary.
 *
 * @param index        0-based index in chronological order (0 = oldest)
 * @param totalCount   total number of messages
 * @param config       recency tuning knobs
 */
export function computeRecencyScore(
  index: number,
  totalCount: number,
  config: RecencyConfig = DEFAULT_RECENCY_CONFIG,
): number {
  const distFromEnd = totalCount - 1 - index; // 0 = newest
  if (distFromEnd < config.recentCount) return 1.0;

  const age = distFromEnd - config.recentCount + 1;
  const decay = Math.pow(0.5, age / config.halfLife);
  return Math.max(config.floor, decay);
}

/**
 * Relevance score based on message characteristics.
 * - User messages score higher (carry intent).
 * - Messages with code fences or file paths score higher.
 */
export function computeRelevanceScore(message: {
  role: string;
  content: string;
}): number {
  let score = 0.5;

  // User messages carry intent — more valuable for context
  if (message.role === "user") score += 0.2;

  // Code blocks signal technical context
  if (message.content.includes("```")) score += 0.15;

  // File paths / references
  if (/(?:\/[\w.-]+){2,}|[\w.-]+\.\w{1,5}/.test(message.content)) {
    score += 0.1;
  }

  // Mentions of task-like entities (task, sprint, epic, story, PR, issue)
  if (
    /\b(?:task|sprint|epic|story|pr|issue|bug|feature)\b/i.test(message.content)
  ) {
    score += 0.05;
  }

  return Math.min(1.0, score);
}

/**
 * Composite score combining recency and relevance.
 * Weights come from PipelineConfig.ranking.weights.
 */
export function computeCompositeScore(
  recency: number,
  relevance: number,
  weights: { recency: number; semantic: number },
): number {
  const total = weights.recency + weights.semantic;
  if (total === 0) return 0;
  return (recency * weights.recency + relevance * weights.semantic) / total;
}

// ─── Fragment creation ──────────────────────────────────────────────────

interface RawMessage {
  id: string;
  role: string;
  content: string;
  createdAt: Date;
  metadata: unknown;
  source?: string;
}

function messageToFragment(msg: RawMessage, score: number): ContextFragment {
  return {
    id: msg.id,
    source: "conversation_history",
    content: `[${msg.role}]: ${msg.content}`,
    tokenCount: estimateTokens(`[${msg.role}]: ${msg.content}`),
    relevanceScore: score,
    metadata: {
      role: msg.role,
      createdAt: msg.createdAt.toISOString(),
      originalMessageId: msg.id,
    },
  };
}

/**
 * Build a summary fragment for messages that were excluded due to budget.
 */
function buildSummaryFragment(
  excludedMessages: RawMessage[],
): ContextFragment | null {
  if (excludedMessages.length === 0) return null;

  const roles = new Map<string, number>();
  for (const m of excludedMessages) {
    roles.set(m.role, (roles.get(m.role) ?? 0) + 1);
  }
  const roleBreakdown = Array.from(roles.entries())
    .map(([role, count]) => `${count} ${role}`)
    .join(", ");

  const content = `[summary]: ${excludedMessages.length} earlier messages omitted (${roleBreakdown}). These messages covered earlier conversation context.`;

  return {
    id: `summary-${excludedMessages[0].id}`,
    source: "conversation_history",
    content,
    tokenCount: estimateTokens(content),
    relevanceScore: 0.1,
    metadata: {
      type: "summary",
      excludedCount: excludedMessages.length,
      roleBreakdown: Object.fromEntries(roles),
    },
  };
}

// ─── Main compiler ──────────────────────────────────────────────────────

export interface CompileThreadHistoryOptions {
  threadId: string;
  workspaceId: string;
  tokenBudget: number;
  config?: Partial<PipelineConfig>;
}

/**
 * Compile thread message history into ranked, budget-constrained
 * ContextFragment[] for the context compilation pipeline.
 */
export async function compileThreadHistory(
  db: DB,
  options: CompileThreadHistoryOptions,
): Promise<ContextFragment[]> {
  const { threadId, tokenBudget, config } = options;

  const mergedConfig = {
    ...DEFAULT_PIPELINE_CONFIG,
    ...config,
    ranking: {
      ...DEFAULT_PIPELINE_CONFIG.ranking,
      ...config?.ranking,
      weights: {
        ...DEFAULT_PIPELINE_CONFIG.ranking.weights,
        ...config?.ranking?.weights,
      },
    },
    compression: {
      ...DEFAULT_PIPELINE_CONFIG.compression,
      ...config?.compression,
    },
  };

  // 1. Fetch all messages for this thread, chronologically
  const messages = await db
    .select()
    .from(threadMessage)
    .where(eq(threadMessage.threadId, threadId))
    .orderBy(asc(threadMessage.createdAt));

  if (messages.length === 0) return [];

  // 2. Filter out system-internal messages
  const filtered = messages.filter((m) => !EXCLUDED_SOURCES.has(m.role));

  if (filtered.length === 0) return [];

  const recencyConfig: RecencyConfig = {
    recentCount: mergedConfig.compression.keepRecentTurns,
    halfLife: DEFAULT_DECAY_HALF_LIFE,
    floor: DECAY_FLOOR,
  };

  // 3. Score each message
  const scored = filtered.map((msg, index) => {
    const recency = computeRecencyScore(index, filtered.length, recencyConfig);
    const relevance = computeRelevanceScore(msg);
    const composite = computeCompositeScore(recency, relevance, {
      recency: mergedConfig.ranking.weights.recency,
      semantic: mergedConfig.ranking.weights.semantic,
    });
    return { msg: msg as RawMessage, recency, relevance, composite, index };
  });

  // 4. Sort by composite score descending for selection
  const sortedByScore = [...scored].sort((a, b) => b.composite - a.composite);

  // 5. Select fragments within token budget
  let usedTokens = 0;
  const selectedIndices = new Set<number>();
  const excludedMessages: RawMessage[] = [];

  for (const item of sortedByScore) {
    const fragment = messageToFragment(item.msg, item.composite);
    if (usedTokens + fragment.tokenCount <= tokenBudget) {
      usedTokens += fragment.tokenCount;
      selectedIndices.add(item.index);
    } else {
      excludedMessages.push(item.msg);
    }
  }

  // 6. Build the summary fragment for excluded messages
  const summaryFragment = buildSummaryFragment(excludedMessages);
  let includeSummary = false;
  if (summaryFragment) {
    if (usedTokens + summaryFragment.tokenCount <= tokenBudget) {
      usedTokens += summaryFragment.tokenCount;
      includeSummary = true;
    }
  }

  // 7. Re-sort selected messages into chronological order
  const selectedChronological = scored
    .filter((item) => selectedIndices.has(item.index))
    .map((item) => messageToFragment(item.msg, item.composite));

  // 8. Prepend summary if it was included in the budget
  const result: ContextFragment[] = [];
  if (summaryFragment && includeSummary) {
    result.push(summaryFragment);
  }
  result.push(...selectedChronological);

  return result;
}
