// ---------------------------------------------------------------------------
// E42-S05 Token Budget Enforcer
// ---------------------------------------------------------------------------
// Applies hard cap enforcement with priority-based truncation across all
// context sources. Ensures the final assembled context never exceeds the
// model's context window while maximizing included content value.
// ---------------------------------------------------------------------------

import type {
  ContextFragment,
  ContextSource,
  ContextTelemetry,
  PipelineConfig,
  SectionAllocations,
  TokenBudget,
} from "@fennec/types";

// ─── Constants ──────────────────────────────────────────────────────────────

/**
 * Average characters per token. Calibrated for English prose + code.
 * Most tokenizers (cl100k, o200k) average ~3.5–4.5 chars/token for mixed
 * content; we use 4 as the base.
 */
const CHARS_PER_TOKEN = 4;

/**
 * Safety multiplier applied on top of the raw estimate to avoid undercount.
 * 1.15 means we assume the real token count could be up to 15% higher,
 * which prevents the hard cap from being breached by tokenizer variance.
 */
const SAFETY_FACTOR = 1.15;

/**
 * Minimum allocation per source (in tokens) to prevent starvation.
 * Even the lowest-priority source gets at least this many tokens.
 */
const MIN_SOURCE_ALLOCATION = 64;

/**
 * Truncation marker appended when a fragment is tail-truncated.
 */
const TRUNCATION_MARKER = "\n... [truncated]";

// ─── Source → Section mapping ───────────────────────────────────────────────

/**
 * Maps ContextSource values to SectionAllocations keys.
 * Multiple sources can share a single budget section.
 */
const SOURCE_TO_SECTION: Record<ContextSource, keyof SectionAllocations> = {
  workspace_identity: "identity",
  persona: "persona",
  skills: "skills",
  knowledge_docs: "knowledge",
  conversation_history: "conversationHistory",
  task_details: "taskContext",
  sprint_context: "taskContext",
  project_context: "identity",
  codebase_snippets: "codebaseSnippets",
  mcp_tools: "skills",
};

// ─── Token Counting ─────────────────────────────────────────────────────────

/**
 * Estimate the token count for a text string.
 * Uses a calibrated character-based estimator with a safety factor to avoid
 * undercount. Cached values on fragments are trusted (no re-counting).
 */
export function countTokens(text: string): number {
  if (text.length === 0) return 0;
  const rawEstimate = Math.ceil(text.length / CHARS_PER_TOKEN);
  return Math.ceil(rawEstimate * SAFETY_FACTOR);
}

/**
 * Ensure a fragment has an accurate tokenCount. If the fragment already has
 * a non-zero tokenCount we trust it (it was set by the source collector).
 * Otherwise we re-estimate.
 */
function ensureTokenCount(fragment: ContextFragment): ContextFragment {
  if (fragment.tokenCount > 0) return fragment;
  return { ...fragment, tokenCount: countTokens(fragment.content) };
}

// ─── Budget Allocation ──────────────────────────────────────────────────────

interface SourceBudget {
  section: keyof SectionAllocations;
  allocated: number;
  used: number;
}

/**
 * Calculate per-section absolute token limits from the budget config.
 * Returns a map of section key → allocated tokens.
 */
function calculateSectionBudgets(
  budget: TokenBudget,
): Record<keyof SectionAllocations, number> {
  const available = budget.maxInputTokens - budget.outputTokenReserve;
  const allocs = budget.sectionAllocations;

  const result = {} as Record<keyof SectionAllocations, number>;
  for (const key of Object.keys(allocs) as (keyof SectionAllocations)[]) {
    const ratio = allocs[key];
    result[key] = Math.max(
      MIN_SOURCE_ALLOCATION,
      Math.floor(available * ratio),
    );
  }
  return result;
}

/**
 * Group fragments by their budget section.
 */
function groupBySection(
  fragments: ContextFragment[],
): Map<keyof SectionAllocations, ContextFragment[]> {
  const groups = new Map<keyof SectionAllocations, ContextFragment[]>();
  for (const frag of fragments) {
    const section = SOURCE_TO_SECTION[frag.source];
    if (!groups.has(section)) {
      groups.set(section, []);
    }
    groups.get(section)!.push(frag);
  }
  return groups;
}

// ─── Truncation ─────────────────────────────────────────────────────────────

/**
 * Truncate text to fit within `maxTokens`, cutting at a line or sentence
 * boundary. Returns the truncated text with a marker appended.
 */
export function truncateToFit(text: string, maxTokens: number): string {
  if (maxTokens <= 0) return "";

  const markerTokens = countTokens(TRUNCATION_MARKER);
  const contentBudget = maxTokens - markerTokens;
  if (contentBudget <= 0) return "";

  // Convert token budget to approximate character limit
  // Use base rate without safety factor for the char limit (we already
  // accounted for safety in the budget itself)
  const maxChars = Math.floor(
    (contentBudget / SAFETY_FACTOR) * CHARS_PER_TOKEN,
  );
  if (text.length <= maxChars) return text;

  const slice = text.slice(0, maxChars);

  // Try to cut at a line boundary
  const lastNewline = slice.lastIndexOf("\n");
  if (lastNewline > maxChars * 0.5) {
    return slice.slice(0, lastNewline) + TRUNCATION_MARKER;
  }

  // Try to cut at a sentence boundary
  const lastSentence = slice.search(/[.!?]\s+[A-Z][^.]*$/);
  if (lastSentence > maxChars * 0.5) {
    return slice.slice(0, lastSentence + 1) + TRUNCATION_MARKER;
  }

  return slice + TRUNCATION_MARKER;
}

// ─── Per-Source Priority Truncation ─────────────────────────────────────────

/**
 * Apply per-source budget enforcement using priority-based truncation.
 * Within each section, fragments are sorted by relevanceScore descending.
 * Lowest-scored fragments are dropped first. If a fragment partially fits,
 * it is tail-truncated.
 */
function applyPerSourceBudgets(
  sectionGroups: Map<keyof SectionAllocations, ContextFragment[]>,
  sectionBudgets: Record<keyof SectionAllocations, number>,
  truncationStrategy: string,
): {
  included: ContextFragment[];
  excluded: ContextFragment[];
  sectionUsage: Record<keyof SectionAllocations, number>;
} {
  const included: ContextFragment[] = [];
  const excluded: ContextFragment[] = [];
  const sectionUsage = {} as Record<keyof SectionAllocations, number>;

  // Initialize usage tracking
  for (const key of Object.keys(
    sectionBudgets,
  ) as (keyof SectionAllocations)[]) {
    sectionUsage[key] = 0;
  }

  // First pass: calculate demand per section
  const sectionDemand = {} as Record<keyof SectionAllocations, number>;
  for (const key of Object.keys(
    sectionBudgets,
  ) as (keyof SectionAllocations)[]) {
    const frags = sectionGroups.get(key) ?? [];
    sectionDemand[key] = frags.reduce((sum, f) => sum + f.tokenCount, 0);
  }

  // Elastic allocation: redistribute unused budget to sections that need more.
  // Sections that use less than their allocation donate surplus to over-budget sections.
  const elasticBudgets = { ...sectionBudgets };
  let surplus = 0;
  const overBudgetSections: (keyof SectionAllocations)[] = [];

  for (const key of Object.keys(
    sectionBudgets,
  ) as (keyof SectionAllocations)[]) {
    const demand = sectionDemand[key] ?? 0;
    const allocation = sectionBudgets[key];
    if (demand < allocation) {
      surplus += allocation - demand;
      elasticBudgets[key] = demand; // shrink to actual demand
    } else if (demand > allocation) {
      overBudgetSections.push(key);
    }
  }

  // Distribute surplus proportionally to over-budget sections by their excess demand
  if (surplus > 0 && overBudgetSections.length > 0) {
    const totalExcess = overBudgetSections.reduce(
      (sum, key) => sum + (sectionDemand[key] - sectionBudgets[key]),
      0,
    );
    for (const key of overBudgetSections) {
      const excess = sectionDemand[key] - sectionBudgets[key];
      const share = totalExcess > 0 ? (excess / totalExcess) * surplus : 0;
      elasticBudgets[key] = sectionBudgets[key] + Math.floor(share);
    }
  }

  // Second pass: enforce per-section budgets with priority-based truncation
  for (const key of Object.keys(
    elasticBudgets,
  ) as (keyof SectionAllocations)[]) {
    const budget = elasticBudgets[key];
    const frags = sectionGroups.get(key) ?? [];

    // Sort by relevanceScore descending — highest value first
    const sorted = [...frags].sort(
      (a, b) => b.relevanceScore - a.relevanceScore,
    );

    let used = 0;
    for (const frag of sorted) {
      if (used + frag.tokenCount <= budget) {
        // Fits entirely
        included.push(frag);
        used += frag.tokenCount;
      } else if (used < budget && truncationStrategy === "tail_truncate") {
        // Partially fits — tail truncate
        const remaining = budget - used;
        const truncatedContent = truncateToFit(frag.content, remaining);
        if (truncatedContent.length > 0) {
          const truncatedFrag: ContextFragment = {
            ...frag,
            content: truncatedContent,
            tokenCount: countTokens(truncatedContent),
            metadata: { ...frag.metadata, truncated: true },
          };
          included.push(truncatedFrag);
          used += truncatedFrag.tokenCount;
        } else {
          excluded.push(frag);
        }
      } else {
        // Doesn't fit — drop
        excluded.push(frag);
      }
    }

    sectionUsage[key] = used;
  }

  return { included, excluded, sectionUsage };
}

// ─── Hard Cap Enforcement ───────────────────────────────────────────────────

/**
 * After per-source truncation, verify total does not exceed the hard cap.
 * If it does, apply cross-source truncation by dropping the lowest-scored
 * fragments globally until the total fits.
 */
function enforceHardCap(
  fragments: ContextFragment[],
  hardCap: number,
): { fragments: ContextFragment[]; droppedCount: number } {
  const total = fragments.reduce((sum, f) => sum + f.tokenCount, 0);
  if (total <= hardCap) {
    return { fragments, droppedCount: 0 };
  }

  // Sort by relevanceScore ascending — drop lowest first
  const sorted = [...fragments].sort(
    (a, b) => a.relevanceScore - b.relevanceScore,
  );

  let currentTotal = total;
  let droppedCount = 0;
  const toDrop = new Set<string>();

  for (const frag of sorted) {
    if (currentTotal <= hardCap) break;
    toDrop.add(frag.id);
    currentTotal -= frag.tokenCount;
    droppedCount++;
  }

  if (droppedCount > 0) {
    console.warn(
      `[token-budget-enforcer] Hard cap enforcement: dropped ${droppedCount} fragment(s) ` +
        `to fit within ${hardCap} tokens (was ${total})`,
    );
  }

  return {
    fragments: fragments.filter((f) => !toDrop.has(f.id)),
    droppedCount,
  };
}

// ─── Telemetry ──────────────────────────────────────────────────────────────

function buildTelemetry(
  originalFragments: ContextFragment[],
  finalFragments: ContextFragment[],
  sectionUsage: Record<keyof SectionAllocations, number>,
  sectionBudgets: Record<keyof SectionAllocations, number>,
  hardCapDropped: number,
  durationMs: number,
): Partial<ContextTelemetry> {
  // Token breakdown by source
  const tokenBreakdown = {} as Record<ContextSource, number>;
  for (const frag of finalFragments) {
    tokenBreakdown[frag.source] =
      (tokenBreakdown[frag.source] ?? 0) + frag.tokenCount;
  }

  // Calculate waste (unused budget across all sections)
  let totalAllocated = 0;
  let totalUsed = 0;
  for (const key of Object.keys(
    sectionBudgets,
  ) as (keyof SectionAllocations)[]) {
    totalAllocated += sectionBudgets[key];
    totalUsed += sectionUsage[key] ?? 0;
  }

  const totalOriginalTokens = originalFragments.reduce(
    (sum, f) => sum + f.tokenCount,
    0,
  );
  const totalFinalTokens = finalFragments.reduce(
    (sum, f) => sum + f.tokenCount,
    0,
  );

  return {
    stageDurations: {
      gather: 0,
      rank: 0,
      compress: 0,
      format: 0,
      budget: durationMs,
    },
    tokenBreakdown,
    itemsGathered: originalFragments.length,
    itemsIncluded: finalFragments.length,
    itemsExcluded: originalFragments.length - finalFragments.length,
    compressionRatio:
      totalOriginalTokens > 0 ? totalFinalTokens / totalOriginalTokens : 1,
  };
}

// ─── Main Entry Point ───────────────────────────────────────────────────────

/**
 * Enforce token budgets on a set of context fragments.
 *
 * 1. Assigns accurate token counts to all fragments.
 * 2. Groups fragments by budget section (via ContextSource mapping).
 * 3. Calculates per-section budgets with elastic reallocation.
 * 4. Applies priority-based truncation within each section.
 * 5. Enforces a hard cap across all sections.
 * 6. Returns the surviving fragments and telemetry data.
 */
export async function enforceTokenBudget(
  fragments: ContextFragment[],
  budget: TokenBudget,
  config: PipelineConfig,
): Promise<{
  fragments: ContextFragment[];
  telemetry: Partial<ContextTelemetry>;
}> {
  const startTime = Date.now();

  // Handle empty input
  if (fragments.length === 0) {
    return {
      fragments: [],
      telemetry: buildTelemetry([], [], {} as any, {} as any, 0, 0),
    };
  }

  // 1. Ensure all fragments have accurate token counts
  const counted = fragments.map(ensureTokenCount);

  // 2. Calculate per-section budgets
  const sectionBudgets = calculateSectionBudgets(budget);

  // 3. Group by section
  const sectionGroups = groupBySection(counted);

  // 4. Apply per-source priority truncation with elastic allocation
  const { included, excluded, sectionUsage } = applyPerSourceBudgets(
    sectionGroups,
    sectionBudgets,
    config.truncationStrategy,
  );

  // 5. Enforce hard cap
  const hardCap = budget.maxInputTokens - budget.outputTokenReserve;
  const { fragments: finalFragments, droppedCount } = enforceHardCap(
    included,
    hardCap,
  );

  const durationMs = Date.now() - startTime;

  // 6. Build telemetry
  const telemetry = buildTelemetry(
    counted,
    finalFragments,
    sectionUsage,
    sectionBudgets,
    droppedCount,
    durationMs,
  );

  return { fragments: finalFragments, telemetry };
}
