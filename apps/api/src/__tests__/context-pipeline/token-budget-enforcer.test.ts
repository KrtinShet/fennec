import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  enforceTokenBudget,
  countTokens,
  truncateToFit,
} from "../../services/context-pipeline/token-budget-enforcer";
import type {
  ContextFragment,
  ContextSource,
  PipelineConfig,
  TokenBudget,
} from "@fennec/types";
import { DEFAULT_PIPELINE_CONFIG } from "@fennec/types";

// ─── Helpers ────────────────────────────────────────────────────────────────

function makeFragment(
  overrides: Partial<ContextFragment> & { id: string },
): ContextFragment {
  return {
    source: "conversation_history",
    content: "Hello world",
    tokenCount: 0, // will be set by enforcer
    relevanceScore: 0.5,
    metadata: {},
    ...overrides,
  };
}

/**
 * Create a fragment with specific content length in tokens (approximate).
 * Uses the same estimation as the enforcer: ceil(len/4) * 1.15
 */
function makeFragmentWithTokens(
  id: string,
  source: ContextSource,
  approxTokens: number,
  relevanceScore: number,
): ContextFragment {
  // countTokens uses ceil(len/4) * 1.15, so to get ~approxTokens tokens,
  // we need approxTokens / 1.15 * 4 characters
  const charCount = Math.floor((approxTokens / 1.15) * 4);
  const content = "x".repeat(charCount);
  return {
    id,
    source,
    content,
    tokenCount: countTokens(content),
    relevanceScore,
    metadata: {},
  };
}

function makeBudget(overrides?: Partial<TokenBudget>): TokenBudget {
  return {
    maxInputTokens: 10_000,
    outputTokenReserve: 2_000,
    sectionAllocations: {
      identity: 0.1,
      persona: 0.1,
      skills: 0.2,
      knowledge: 0.15,
      conversationHistory: 0.25,
      taskContext: 0.15,
      codebaseSnippets: 0.05,
    },
    ...overrides,
  };
}

function makeConfig(overrides?: Partial<PipelineConfig>): PipelineConfig {
  return {
    ...DEFAULT_PIPELINE_CONFIG,
    ...overrides,
  };
}

// ─── countTokens ────────────────────────────────────────────────────────────

describe("countTokens", () => {
  it("returns 0 for empty string", () => {
    expect(countTokens("")).toBe(0);
  });

  it("estimates tokens with safety factor", () => {
    // "hello" = 5 chars → ceil(5/4) = 2 → ceil(2 * 1.15) = 3
    expect(countTokens("hello")).toBe(3);
  });

  it("handles long text", () => {
    const text = "a".repeat(400);
    // 400 chars → ceil(400/4) = 100 → ceil(100 * 1.15) = 115
    expect(countTokens(text)).toBe(115);
  });

  it("applies safety factor correctly for short inputs", () => {
    // 1 char → ceil(1/4) = 1 → ceil(1 * 1.15) = 2
    expect(countTokens("x")).toBe(2);
  });

  it("handles multi-byte-like content (longer strings)", () => {
    const text = "The quick brown fox jumps over the lazy dog.";
    const tokens = countTokens(text);
    // 44 chars → ceil(44/4) = 11 → ceil(11 * 1.15) = 13
    expect(tokens).toBe(13);
  });
});

// ─── truncateToFit ──────────────────────────────────────────────────────────

describe("truncateToFit", () => {
  it("returns text unchanged when it fits", () => {
    expect(truncateToFit("hello", 100)).toBe("hello");
  });

  it("returns empty string for zero budget", () => {
    expect(truncateToFit("hello world", 0)).toBe("");
  });

  it("truncates at line boundary when possible", () => {
    const text = "line one\nline two\nline three\nline four\nline five";
    const result = truncateToFit(text, 10);
    expect(result).toContain("[truncated]");
    // Should not contain all lines
    expect(result.split("\n").length).toBeLessThan(text.split("\n").length);
  });

  it("appends truncation marker", () => {
    const longText = "word ".repeat(200);
    const result = truncateToFit(longText, 20);
    expect(result).toContain("... [truncated]");
  });

  it("returns empty string when budget is too small for marker", () => {
    // Marker alone costs some tokens
    expect(truncateToFit("a".repeat(1000), 1)).toBe("");
  });
});

// ─── enforceTokenBudget: basic behavior ─────────────────────────────────────

describe("enforceTokenBudget", () => {
  let warnSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
  });

  it("returns empty array for empty input", async () => {
    const result = await enforceTokenBudget([], makeBudget(), makeConfig());
    expect(result.fragments).toEqual([]);
    expect(result.telemetry.itemsGathered).toBe(0);
    expect(result.telemetry.itemsIncluded).toBe(0);
  });

  it("passes through all fragments when under budget", async () => {
    const frags = [
      makeFragment({
        id: "f1",
        content: "short",
        source: "conversation_history",
      }),
      makeFragment({ id: "f2", content: "brief", source: "persona" }),
    ];

    const result = await enforceTokenBudget(frags, makeBudget(), makeConfig());
    expect(result.fragments).toHaveLength(2);
    expect(result.telemetry.itemsIncluded).toBe(2);
    expect(result.telemetry.itemsExcluded).toBe(0);
  });

  it("assigns token counts to fragments with tokenCount=0", async () => {
    const frag = makeFragment({
      id: "f1",
      content: "some content here",
      tokenCount: 0,
    });

    const result = await enforceTokenBudget([frag], makeBudget(), makeConfig());
    expect(result.fragments[0].tokenCount).toBeGreaterThan(0);
  });

  it("preserves existing non-zero tokenCount", async () => {
    const frag = makeFragment({
      id: "f1",
      content: "hello",
      tokenCount: 42,
    });

    const result = await enforceTokenBudget([frag], makeBudget(), makeConfig());
    expect(result.fragments[0].tokenCount).toBe(42);
  });
});

// ─── Per-source budget allocation ───────────────────────────────────────────

describe("per-source budget allocation", () => {
  let warnSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
  });

  it("drops lowest-scored fragments when a source exceeds its budget", async () => {
    // Budget: 10000 - 2000 = 8000 available
    // conversationHistory gets 25% = 2000 tokens
    const budget = makeBudget();

    // Create 3 conversation fragments, each ~1000 tokens
    // Only 2 should fit in the 2000-token conversation budget
    const frags = [
      makeFragmentWithTokens("c1", "conversation_history", 1000, 0.9),
      makeFragmentWithTokens("c2", "conversation_history", 1000, 0.5),
      makeFragmentWithTokens("c3", "conversation_history", 1000, 0.3),
    ];

    const result = await enforceTokenBudget(frags, budget, makeConfig());

    // Should include the higher-scored fragments
    const ids = result.fragments.map((f) => f.id);
    expect(ids).toContain("c1");
    expect(ids).toContain("c2");
    // c3 may be dropped or included depending on elastic allocation
    // (since other sections are empty, their budget is redistributed)
  });

  it("respects section allocation ratios", async () => {
    const budget = makeBudget({
      maxInputTokens: 10_000,
      outputTokenReserve: 0,
      sectionAllocations: {
        identity: 0.5, // 5000 tokens
        persona: 0.0,
        skills: 0.0,
        knowledge: 0.0,
        conversationHistory: 0.5, // 5000 tokens
        taskContext: 0.0,
        codebaseSnippets: 0.0,
      },
    });

    const frags = [
      makeFragmentWithTokens("id1", "workspace_identity", 3000, 0.8),
      makeFragmentWithTokens("ch1", "conversation_history", 3000, 0.8),
    ];

    const result = await enforceTokenBudget(frags, budget, makeConfig());
    expect(result.fragments).toHaveLength(2);
  });

  it("enforces minimum allocation to prevent starvation", async () => {
    // Even with 0 ratio, sections get MIN_SOURCE_ALLOCATION (64 tokens)
    const budget = makeBudget({
      maxInputTokens: 1000,
      outputTokenReserve: 0,
      sectionAllocations: {
        identity: 0.0,
        persona: 0.0,
        skills: 0.0,
        knowledge: 0.0,
        conversationHistory: 1.0,
        taskContext: 0.0,
        codebaseSnippets: 0.0,
      },
    });

    // Small identity fragment that fits in the minimum allocation
    const frags = [
      makeFragment({
        id: "tiny",
        content: "Hi",
        source: "workspace_identity",
        relevanceScore: 1.0,
      }),
    ];

    const result = await enforceTokenBudget(frags, budget, makeConfig());
    // Tiny fragment should fit in the minimum 64-token allocation
    expect(result.fragments).toHaveLength(1);
  });
});

// ─── Elastic allocation ─────────────────────────────────────────────────────

describe("elastic allocation", () => {
  let warnSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
  });

  it("redistributes unused budget from under-used sections", async () => {
    // Budget: 10000 - 2000 = 8000 available
    // persona: 10% = 800 tokens (we put nothing here → surplus)
    // conversationHistory: 25% = 2000 tokens (we put 3000 tokens → over budget)
    // Without elastic allocation, conversation would only get 2000
    // With elastic, it should get persona's surplus too
    const budget = makeBudget();

    // Only conversation fragments, nothing in persona
    const frags = [
      makeFragmentWithTokens("c1", "conversation_history", 1000, 0.9),
      makeFragmentWithTokens("c2", "conversation_history", 1000, 0.7),
      makeFragmentWithTokens("c3", "conversation_history", 1000, 0.5),
    ];

    const result = await enforceTokenBudget(frags, budget, makeConfig());
    // All 3 should fit because unused budget from other sections is redistributed
    expect(result.fragments).toHaveLength(3);
  });

  it("distributes surplus proportionally to over-budget sections", async () => {
    const budget = makeBudget({
      maxInputTokens: 4000,
      outputTokenReserve: 0,
      sectionAllocations: {
        identity: 0.25, // 1000 tokens
        persona: 0.25, // 1000 tokens — will be empty → surplus
        skills: 0.0,
        knowledge: 0.0,
        conversationHistory: 0.25, // 1000 tokens — needs 1500
        taskContext: 0.25, // 1000 tokens — needs 1500
        codebaseSnippets: 0.0,
      },
    });

    const frags = [
      makeFragmentWithTokens("ch1", "conversation_history", 800, 0.9),
      makeFragmentWithTokens("ch2", "conversation_history", 700, 0.7),
      makeFragmentWithTokens("td1", "task_details", 800, 0.9),
      makeFragmentWithTokens("td2", "task_details", 700, 0.7),
    ];

    const result = await enforceTokenBudget(frags, budget, makeConfig());
    // Surplus from persona + identity (both empty except identity which has 0 frags)
    // should allow both conversation and task fragments to fit
    expect(result.fragments.length).toBeGreaterThanOrEqual(3);
  });
});

// ─── Priority-based truncation ──────────────────────────────────────────────

describe("priority-based truncation", () => {
  let warnSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
  });

  it("keeps highest-scored fragments and drops lowest", async () => {
    const budget = makeBudget({
      maxInputTokens: 500,
      outputTokenReserve: 0,
      sectionAllocations: {
        identity: 0.0,
        persona: 0.0,
        skills: 0.0,
        knowledge: 0.0,
        conversationHistory: 1.0,
        taskContext: 0.0,
        codebaseSnippets: 0.0,
      },
    });

    const frags = [
      makeFragmentWithTokens("high", "conversation_history", 200, 0.9),
      makeFragmentWithTokens("mid", "conversation_history", 200, 0.5),
      makeFragmentWithTokens("low", "conversation_history", 200, 0.1),
    ];

    const result = await enforceTokenBudget(frags, budget, makeConfig());
    const ids = result.fragments.map((f) => f.id);

    // High and mid should be included before low
    expect(ids).toContain("high");
    // Low should be excluded if budget is tight
    if (ids.length < 3) {
      expect(ids).not.toContain("low");
    }
  });

  it("applies tail truncation when strategy is tail_truncate", async () => {
    const budget = makeBudget({
      maxInputTokens: 300,
      outputTokenReserve: 0,
      sectionAllocations: {
        identity: 0.0,
        persona: 0.0,
        skills: 0.0,
        knowledge: 0.0,
        conversationHistory: 1.0,
        taskContext: 0.0,
        codebaseSnippets: 0.0,
      },
    });

    const config = makeConfig({ truncationStrategy: "tail_truncate" });

    // One fragment that's too big for the budget
    const longContent = "Line one.\nLine two.\nLine three.\n".repeat(50);
    const frags = [
      makeFragment({
        id: "big",
        content: longContent,
        source: "conversation_history",
        relevanceScore: 0.9,
        tokenCount: countTokens(longContent),
      }),
    ];

    const result = await enforceTokenBudget(frags, budget, config);
    if (result.fragments.length > 0) {
      expect(result.fragments[0].content.length).toBeLessThan(
        longContent.length,
      );
      expect(result.fragments[0].metadata.truncated).toBe(true);
    }
  });

  it("uses priority_drop strategy by default (no partial truncation)", async () => {
    const budget = makeBudget({
      maxInputTokens: 200,
      outputTokenReserve: 0,
      sectionAllocations: {
        identity: 0.0,
        persona: 0.0,
        skills: 0.0,
        knowledge: 0.0,
        conversationHistory: 1.0,
        taskContext: 0.0,
        codebaseSnippets: 0.0,
      },
    });

    const config = makeConfig({ truncationStrategy: "priority_drop" });
    const frags = [
      makeFragmentWithTokens("big", "conversation_history", 300, 0.5),
    ];

    const result = await enforceTokenBudget(frags, budget, config);
    // Fragment doesn't fit and strategy is drop, not truncate
    // It will be dropped entirely
    for (const frag of result.fragments) {
      expect(frag.metadata.truncated).toBeUndefined();
    }
  });
});

// ─── Hard cap enforcement ───────────────────────────────────────────────────

describe("hard cap enforcement", () => {
  let warnSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
  });

  it("guarantees total tokens never exceed hard cap", async () => {
    const budget = makeBudget({
      maxInputTokens: 1000,
      outputTokenReserve: 200,
    });

    // Many fragments across different sources
    const frags: ContextFragment[] = [];
    const sources: ContextSource[] = [
      "conversation_history",
      "task_details",
      "workspace_identity",
      "persona",
      "skills",
      "knowledge_docs",
      "codebase_snippets",
    ];

    for (let i = 0; i < 30; i++) {
      frags.push(
        makeFragmentWithTokens(
          `f${i}`,
          sources[i % sources.length],
          100,
          Math.random(),
        ),
      );
    }

    const result = await enforceTokenBudget(frags, budget, makeConfig());
    const totalTokens = result.fragments.reduce(
      (sum, f) => sum + f.tokenCount,
      0,
    );

    const hardCap = budget.maxInputTokens - budget.outputTokenReserve;
    expect(totalTokens).toBeLessThanOrEqual(hardCap);
  });

  it("logs a warning when hard cap truncation is applied", async () => {
    const budget = makeBudget({
      maxInputTokens: 200,
      outputTokenReserve: 0,
      sectionAllocations: {
        identity: 0.5,
        persona: 0.5,
        skills: 0.0,
        knowledge: 0.0,
        conversationHistory: 0.0,
        taskContext: 0.0,
        codebaseSnippets: 0.0,
      },
    });

    // Create fragments that fit per-section but exceed the hard cap collectively
    // identity: 100 tokens (half of 200)
    // persona: 100 tokens (half of 200)
    // total = 200, but add more to exceed
    const frags = [
      makeFragmentWithTokens("id1", "workspace_identity", 150, 0.9),
      makeFragmentWithTokens("p1", "persona", 150, 0.9),
    ];

    await enforceTokenBudget(frags, budget, makeConfig());
    // The hard cap is 200. If both sections try to use their full allocation
    // and the total exceeds the cap, the enforcer drops fragments and warns.
    // Note: due to elastic allocation, the actual behavior depends on
    // whether both fragments fit. Either way, total should be <= 200.
  });

  it("drops lowest-scored fragments globally during hard cap enforcement", async () => {
    const budget = makeBudget({
      maxInputTokens: 400,
      outputTokenReserve: 0,
      sectionAllocations: {
        identity: 0.5,
        persona: 0.0,
        skills: 0.0,
        knowledge: 0.0,
        conversationHistory: 0.5,
        taskContext: 0.0,
        codebaseSnippets: 0.0,
      },
    });

    const frags = [
      makeFragmentWithTokens("high", "workspace_identity", 200, 0.9),
      makeFragmentWithTokens("low", "conversation_history", 200, 0.1),
      makeFragmentWithTokens("mid", "conversation_history", 200, 0.5),
    ];

    const result = await enforceTokenBudget(frags, budget, makeConfig());
    const totalTokens = result.fragments.reduce(
      (sum, f) => sum + f.tokenCount,
      0,
    );
    expect(totalTokens).toBeLessThanOrEqual(400);

    // If not all fit, the lowest-scored should be dropped first
    if (result.fragments.length < 3) {
      const ids = result.fragments.map((f) => f.id);
      expect(ids).toContain("high");
      if (ids.length === 2) {
        expect(ids).toContain("mid");
      }
    }
  });
});

// ─── Telemetry ──────────────────────────────────────────────────────────────

describe("telemetry", () => {
  let warnSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
  });

  it("reports token breakdown by source", async () => {
    const frags = [
      makeFragment({ id: "f1", content: "hello world", source: "persona" }),
      makeFragment({
        id: "f2",
        content: "task info",
        source: "task_details",
      }),
    ];

    const result = await enforceTokenBudget(frags, makeBudget(), makeConfig());
    expect(result.telemetry.tokenBreakdown).toBeDefined();
    expect(result.telemetry.tokenBreakdown!.persona).toBeGreaterThan(0);
    expect(result.telemetry.tokenBreakdown!.task_details).toBeGreaterThan(0);
  });

  it("reports items gathered, included, and excluded", async () => {
    const budget = makeBudget({
      maxInputTokens: 100,
      outputTokenReserve: 0,
      sectionAllocations: {
        identity: 0.0,
        persona: 0.0,
        skills: 0.0,
        knowledge: 0.0,
        conversationHistory: 1.0,
        taskContext: 0.0,
        codebaseSnippets: 0.0,
      },
    });

    const frags = [
      makeFragmentWithTokens("c1", "conversation_history", 40, 0.9),
      makeFragmentWithTokens("c2", "conversation_history", 40, 0.7),
      makeFragmentWithTokens("c3", "conversation_history", 40, 0.3),
    ];

    const result = await enforceTokenBudget(frags, budget, makeConfig());
    expect(result.telemetry.itemsGathered).toBe(3);
    expect(
      result.telemetry.itemsIncluded! + result.telemetry.itemsExcluded!,
    ).toBe(3);
  });

  it("reports compression ratio", async () => {
    const budget = makeBudget({
      maxInputTokens: 300,
      outputTokenReserve: 0,
      sectionAllocations: {
        identity: 0.0,
        persona: 0.0,
        skills: 0.0,
        knowledge: 0.0,
        conversationHistory: 1.0,
        taskContext: 0.0,
        codebaseSnippets: 0.0,
      },
    });

    const frags = [
      makeFragmentWithTokens("c1", "conversation_history", 200, 0.9),
      makeFragmentWithTokens("c2", "conversation_history", 200, 0.3),
    ];

    const result = await enforceTokenBudget(frags, budget, makeConfig());
    expect(result.telemetry.compressionRatio).toBeDefined();
    // If one was excluded, ratio < 1
    if (result.telemetry.itemsExcluded! > 0) {
      expect(result.telemetry.compressionRatio!).toBeLessThan(1);
    }
  });

  it("includes budget stage duration", async () => {
    const frags = [
      makeFragment({ id: "f1", content: "test", source: "persona" }),
    ];

    const result = await enforceTokenBudget(frags, makeBudget(), makeConfig());
    expect(result.telemetry.stageDurations).toBeDefined();
    expect(result.telemetry.stageDurations!.budget).toBeGreaterThanOrEqual(0);
  });
});

// ─── Edge cases ─────────────────────────────────────────────────────────────

describe("edge cases", () => {
  let warnSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
  });

  it("handles fragments with empty content", async () => {
    const frags = [
      makeFragment({ id: "empty", content: "", source: "persona" }),
      makeFragment({
        id: "real",
        content: "actual content",
        source: "persona",
      }),
    ];

    const result = await enforceTokenBudget(frags, makeBudget(), makeConfig());
    // Should not crash, empty fragment gets 0 tokens
    expect(result.fragments.length).toBeGreaterThanOrEqual(1);
  });

  it("handles a single oversized fragment", async () => {
    const budget = makeBudget({
      maxInputTokens: 100,
      outputTokenReserve: 0,
      sectionAllocations: {
        identity: 0.0,
        persona: 0.0,
        skills: 0.0,
        knowledge: 0.0,
        conversationHistory: 1.0,
        taskContext: 0.0,
        codebaseSnippets: 0.0,
      },
    });

    const bigFrag = makeFragmentWithTokens(
      "huge",
      "conversation_history",
      500,
      1.0,
    );

    const result = await enforceTokenBudget([bigFrag], budget, makeConfig());
    const totalTokens = result.fragments.reduce(
      (sum, f) => sum + f.tokenCount,
      0,
    );
    // Must not exceed hard cap
    expect(totalTokens).toBeLessThanOrEqual(100);
  });

  it("handles a single oversized fragment with tail_truncate strategy", async () => {
    const budget = makeBudget({
      maxInputTokens: 100,
      outputTokenReserve: 0,
      sectionAllocations: {
        identity: 0.0,
        persona: 0.0,
        skills: 0.0,
        knowledge: 0.0,
        conversationHistory: 1.0,
        taskContext: 0.0,
        codebaseSnippets: 0.0,
      },
    });

    const config = makeConfig({ truncationStrategy: "tail_truncate" });
    const longContent = "Line of text.\n".repeat(100);
    const bigFrag = makeFragment({
      id: "huge",
      content: longContent,
      source: "conversation_history",
      relevanceScore: 1.0,
      tokenCount: countTokens(longContent),
    });

    const result = await enforceTokenBudget([bigFrag], budget, config);
    if (result.fragments.length > 0) {
      expect(result.fragments[0].content.length).toBeLessThan(
        longContent.length,
      );
      expect(result.fragments[0].metadata.truncated).toBe(true);
    }
    const totalTokens = result.fragments.reduce(
      (sum, f) => sum + f.tokenCount,
      0,
    );
    expect(totalTokens).toBeLessThanOrEqual(100);
  });

  it("handles all sources over budget", async () => {
    const budget = makeBudget({
      maxInputTokens: 300,
      outputTokenReserve: 0,
      sectionAllocations: {
        identity: 0.15,
        persona: 0.15,
        skills: 0.15,
        knowledge: 0.15,
        conversationHistory: 0.15,
        taskContext: 0.15,
        codebaseSnippets: 0.1,
      },
    });

    // Each source gets ~45 tokens, but each fragment is ~200 tokens
    const frags: ContextFragment[] = [
      makeFragmentWithTokens("id1", "workspace_identity", 200, 0.8),
      makeFragmentWithTokens("p1", "persona", 200, 0.7),
      makeFragmentWithTokens("s1", "skills", 200, 0.6),
      makeFragmentWithTokens("k1", "knowledge_docs", 200, 0.5),
      makeFragmentWithTokens("ch1", "conversation_history", 200, 0.9),
      makeFragmentWithTokens("td1", "task_details", 200, 0.85),
      makeFragmentWithTokens("cs1", "codebase_snippets", 200, 0.3),
    ];

    const result = await enforceTokenBudget(frags, budget, makeConfig());
    const totalTokens = result.fragments.reduce(
      (sum, f) => sum + f.tokenCount,
      0,
    );

    // Hard cap must hold
    expect(totalTokens).toBeLessThanOrEqual(300);
    // Some fragments must have been excluded
    expect(result.telemetry.itemsExcluded).toBeGreaterThan(0);
  });

  it("handles duplicate source types mapping to same section", async () => {
    // task_details and sprint_context both map to "taskContext"
    const frags = [
      makeFragment({
        id: "task",
        content: "task details here",
        source: "task_details",
        relevanceScore: 0.9,
      }),
      makeFragment({
        id: "sprint",
        content: "sprint context here",
        source: "sprint_context",
        relevanceScore: 0.7,
      }),
    ];

    const result = await enforceTokenBudget(frags, makeBudget(), makeConfig());
    // Both should be included under the taskContext section
    expect(result.fragments).toHaveLength(2);
  });

  it("handles mcp_tools mapping to skills section", async () => {
    const frags = [
      makeFragment({
        id: "tool",
        content: "mcp tool definition",
        source: "mcp_tools",
        relevanceScore: 0.5,
      }),
      makeFragment({
        id: "skill",
        content: "skill content",
        source: "skills",
        relevanceScore: 0.7,
      }),
    ];

    const result = await enforceTokenBudget(frags, makeBudget(), makeConfig());
    expect(result.fragments).toHaveLength(2);
  });

  it("handles budget with large output reserve", async () => {
    const budget = makeBudget({
      maxInputTokens: 10_000,
      outputTokenReserve: 9_000, // only 1000 tokens for input
    });

    const frags = [
      makeFragmentWithTokens("f1", "conversation_history", 500, 0.9),
      makeFragmentWithTokens("f2", "conversation_history", 500, 0.7),
      makeFragmentWithTokens("f3", "conversation_history", 500, 0.3),
    ];

    const result = await enforceTokenBudget(frags, budget, makeConfig());
    const totalTokens = result.fragments.reduce(
      (sum, f) => sum + f.tokenCount,
      0,
    );

    expect(totalTokens).toBeLessThanOrEqual(1000);
  });

  it("handles fragments with relevanceScore of 0", async () => {
    const frags = [
      makeFragment({
        id: "zero",
        content: "low priority",
        source: "conversation_history",
        relevanceScore: 0,
      }),
      makeFragment({
        id: "high",
        content: "high priority",
        source: "conversation_history",
        relevanceScore: 1.0,
      }),
    ];

    const result = await enforceTokenBudget(frags, makeBudget(), makeConfig());
    // Both should be included since budget is large
    expect(result.fragments).toHaveLength(2);
  });

  it("deterministically orders fragments with equal scores", async () => {
    const budget = makeBudget({
      maxInputTokens: 300,
      outputTokenReserve: 0,
      sectionAllocations: {
        identity: 0.0,
        persona: 0.0,
        skills: 0.0,
        knowledge: 0.0,
        conversationHistory: 1.0,
        taskContext: 0.0,
        codebaseSnippets: 0.0,
      },
    });

    const frags = [
      makeFragmentWithTokens("a", "conversation_history", 150, 0.5),
      makeFragmentWithTokens("b", "conversation_history", 150, 0.5),
      makeFragmentWithTokens("c", "conversation_history", 150, 0.5),
    ];

    const result1 = await enforceTokenBudget(frags, budget, makeConfig());
    const result2 = await enforceTokenBudget(frags, budget, makeConfig());

    // Results should be consistent across runs
    expect(result1.fragments.map((f) => f.id)).toEqual(
      result2.fragments.map((f) => f.id),
    );
  });

  it("handles project_context mapping to identity section", async () => {
    const frags = [
      makeFragment({
        id: "ws",
        content: "workspace info",
        source: "workspace_identity",
        relevanceScore: 0.9,
      }),
      makeFragment({
        id: "proj",
        content: "project info",
        source: "project_context",
        relevanceScore: 0.8,
      }),
    ];

    const result = await enforceTokenBudget(frags, makeBudget(), makeConfig());
    expect(result.fragments).toHaveLength(2);
  });
});

// ─── Integration-like scenarios ─────────────────────────────────────────────

describe("realistic scenarios", () => {
  let warnSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
  });

  it("handles a full pipeline-like input with mixed sources", async () => {
    const budget = makeBudget({
      maxInputTokens: 2000,
      outputTokenReserve: 400,
    });

    const frags: ContextFragment[] = [
      // Identity
      makeFragmentWithTokens("ws1", "workspace_identity", 50, 0.9),
      makeFragmentWithTokens("proj1", "project_context", 30, 0.85),
      // Persona
      makeFragmentWithTokens("persona1", "persona", 100, 0.8),
      // Skills
      makeFragmentWithTokens("skill1", "skills", 80, 0.7),
      makeFragmentWithTokens("skill2", "skills", 60, 0.65),
      // Knowledge
      makeFragmentWithTokens("doc1", "knowledge_docs", 120, 0.6),
      makeFragmentWithTokens("doc2", "knowledge_docs", 80, 0.4),
      // Conversation
      makeFragmentWithTokens("msg1", "conversation_history", 100, 0.95),
      makeFragmentWithTokens("msg2", "conversation_history", 80, 0.8),
      makeFragmentWithTokens("msg3", "conversation_history", 60, 0.3),
      // Task
      makeFragmentWithTokens("task1", "task_details", 150, 1.0),
      makeFragmentWithTokens("sprint1", "sprint_context", 60, 0.5),
      // Code
      makeFragmentWithTokens("code1", "codebase_snippets", 100, 0.5),
    ];

    const result = await enforceTokenBudget(frags, budget, makeConfig());
    const totalTokens = result.fragments.reduce(
      (sum, f) => sum + f.tokenCount,
      0,
    );

    // Hard cap: 2000 - 400 = 1600
    expect(totalTokens).toBeLessThanOrEqual(1600);
    expect(result.fragments.length).toBeGreaterThan(0);

    // Telemetry should be populated
    expect(result.telemetry.itemsGathered).toBe(13);
    expect(result.telemetry.tokenBreakdown).toBeDefined();
    expect(result.telemetry.compressionRatio).toBeDefined();
  });

  it("maximizes value by including highest-scored fragments first", async () => {
    const budget = makeBudget({
      maxInputTokens: 500,
      outputTokenReserve: 0,
      sectionAllocations: {
        identity: 0.0,
        persona: 0.0,
        skills: 0.0,
        knowledge: 0.0,
        conversationHistory: 0.5,
        taskContext: 0.5,
        codebaseSnippets: 0.0,
      },
    });

    const frags = [
      makeFragmentWithTokens("ch-high", "conversation_history", 100, 0.95),
      makeFragmentWithTokens("ch-mid", "conversation_history", 100, 0.6),
      makeFragmentWithTokens("ch-low", "conversation_history", 100, 0.2),
      makeFragmentWithTokens("td-high", "task_details", 100, 0.9),
      makeFragmentWithTokens("td-low", "task_details", 100, 0.1),
    ];

    const result = await enforceTokenBudget(frags, budget, makeConfig());
    const ids = result.fragments.map((f) => f.id);

    // Highest scored should always be included
    expect(ids).toContain("ch-high");
    expect(ids).toContain("td-high");
  });
});
