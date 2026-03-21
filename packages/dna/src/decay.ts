import type { DecisionRecord } from './types.js';

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

export interface DecayConfig {
  /** Half-life in days for unpinned items. Default: 30. */
  halfLifeDays: number;

  /** Half-life in days for pinned items. Default: 365. */
  pinnedHalfLifeDays: number;

  /** Minimum relevance score before an item is considered stale. Default: 0.1. */
  minRelevance: number;
}

const DEFAULT_DECAY_CONFIG: DecayConfig = {
  halfLifeDays: 30,
  pinnedHalfLifeDays: 365,
  minRelevance: 0.1,
};

// ---------------------------------------------------------------------------
// Core decay calculation
// ---------------------------------------------------------------------------

const MS_PER_DAY = 86_400_000;

/**
 * Compute the relevance score of an item based on exponential decay.
 *
 * The formula is:  relevance = e^(-lambda * ageDays)
 * where lambda = ln(2) / halfLifeDays
 *
 * Pinned items use a much longer half-life so they decay slowly.
 */
export function calculateRelevance(
  createdAt: Date,
  currentDate: Date,
  pinned: boolean,
  config?: Partial<DecayConfig>,
): number {
  const cfg: DecayConfig = { ...DEFAULT_DECAY_CONFIG, ...config };

  const ageDays = Math.max(
    0,
    (currentDate.getTime() - createdAt.getTime()) / MS_PER_DAY,
  );

  const halfLife = pinned ? cfg.pinnedHalfLifeDays : cfg.halfLifeDays;
  const lambda = Math.LN2 / halfLife;
  const relevance = Math.exp(-lambda * ageDays);

  return Math.max(relevance, 0);
}

// ---------------------------------------------------------------------------
// Batch decay application
// ---------------------------------------------------------------------------

/**
 * Recompute relevance scores for an array of decision records.
 * Returns a new array — does not mutate the input.
 */
export function applyDecay(
  decisions: DecisionRecord[],
  currentDate?: Date,
): DecisionRecord[] {
  const now = currentDate ?? new Date();

  return decisions.map((decision) => {
    const createdAt = new Date(decision.date);
    const relevanceScore = calculateRelevance(createdAt, now, decision.pinned);
    return { ...decision, relevanceScore };
  });
}

// ---------------------------------------------------------------------------
// Relevance filtering
// ---------------------------------------------------------------------------

export interface RelevantEntry {
  content: string;
  relevanceScore: number;
  pinned: boolean;
  createdAt: string;
}

/**
 * Filter and sort entries by relevance, keeping pinned items first and then
 * ordering by descending relevance score.
 *
 * @param entries     - items to filter
 * @param maxEntries  - maximum number of items to return (default: 50)
 * @param minRelevance - minimum relevance threshold (default: 0.1)
 */
export function getRelevantContext<T extends RelevantEntry>(
  entries: T[],
  maxEntries: number = 50,
  minRelevance: number = 0.1,
): T[] {
  return entries
    .filter((entry) => entry.pinned || entry.relevanceScore >= minRelevance)
    .sort((a, b) => {
      // Pinned items always come first
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;

      // Then sort by relevance descending
      return b.relevanceScore - a.relevanceScore;
    })
    .slice(0, maxEntries);
}
