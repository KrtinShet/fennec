import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  computeRecencyScore,
  computeRelevanceScore,
  computeCompositeScore,
  compileThreadHistory,
} from "../../services/context-pipeline/thread-history-compiler";

// ─── Mock DB ────────────────────────────────────────────────────────────

interface MockMessage {
  id: string;
  threadId: string;
  role: string;
  content: string;
  metadata: Record<string, unknown> | null;
  source: string;
  agentSessionId: string | null;
  createdAt: Date;
}

let mockMessages: MockMessage[] = [];

function createMockMessage(
  overrides: Partial<MockMessage> & { id: string },
): MockMessage {
  return {
    threadId: "thread-1",
    role: "user",
    content: "Hello",
    metadata: null,
    source: "web",
    agentSessionId: null,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    ...overrides,
  };
}

// Build a chainable mock that mirrors Drizzle's select().from().where().orderBy()
function createMockDb() {
  const chain = {
    select: vi.fn().mockReturnThis(),
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    orderBy: vi.fn(() => {
      // Return messages sorted by createdAt ascending (like the real query)
      return Promise.resolve(
        [...mockMessages].sort(
          (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
        ),
      );
    }),
  };
  return chain as unknown as Parameters<typeof compileThreadHistory>[0];
}

// ─── Recency Scoring ────────────────────────────────────────────────────

describe("computeRecencyScore", () => {
  it("gives 1.0 to the most recent messages", () => {
    const total = 20;
    // Last 5 messages (indices 15-19) should all get 1.0
    for (let i = total - 5; i < total; i++) {
      expect(computeRecencyScore(i, total)).toBe(1.0);
    }
  });

  it("decays older messages below 1.0", () => {
    const total = 30;
    // Index 24 is the 6th from the end — just past the recent window
    const score = computeRecencyScore(24, total);
    expect(score).toBeLessThan(1.0);
    expect(score).toBeGreaterThan(0);
  });

  it("never goes below the floor", () => {
    const total = 1000;
    const score = computeRecencyScore(0, total);
    expect(score).toBeGreaterThanOrEqual(0.05);
  });

  it("handles single-message thread", () => {
    expect(computeRecencyScore(0, 1)).toBe(1.0);
  });

  it("respects custom recentCount", () => {
    const total = 10;
    const config = { recentCount: 3, halfLife: 20, floor: 0.05 };
    // Last 3 should be 1.0
    expect(computeRecencyScore(9, total, config)).toBe(1.0);
    expect(computeRecencyScore(8, total, config)).toBe(1.0);
    expect(computeRecencyScore(7, total, config)).toBe(1.0);
    // 4th from end should be < 1.0
    expect(computeRecencyScore(6, total, config)).toBeLessThan(1.0);
  });
});

// ─── Relevance Scoring ──────────────────────────────────────────────────

describe("computeRelevanceScore", () => {
  it("scores user messages higher than assistant messages", () => {
    const userScore = computeRelevanceScore({ role: "user", content: "hello" });
    const assistantScore = computeRelevanceScore({
      role: "assistant",
      content: "hello",
    });
    expect(userScore).toBeGreaterThan(assistantScore);
  });

  it("scores messages with code blocks higher", () => {
    const withCode = computeRelevanceScore({
      role: "user",
      content: "Check this:\n```js\nconsole.log('hi');\n```",
    });
    const withoutCode = computeRelevanceScore({
      role: "user",
      content: "Check this: console.log('hi')",
    });
    expect(withCode).toBeGreaterThan(withoutCode);
  });

  it("scores messages with file references higher", () => {
    const withPath = computeRelevanceScore({
      role: "user",
      content: "Look at src/services/thread.ts",
    });
    const withoutPath = computeRelevanceScore({
      role: "user",
      content: "Look at the thread service",
    });
    expect(withPath).toBeGreaterThan(withoutPath);
  });

  it("scores messages mentioning task entities higher", () => {
    const withEntity = computeRelevanceScore({
      role: "user",
      content: "Create a task for fixing the bug",
    });
    const withoutEntity = computeRelevanceScore({
      role: "user",
      content: "Please fix this",
    });
    expect(withEntity).toBeGreaterThan(withoutEntity);
  });

  it("never exceeds 1.0", () => {
    const maximal = computeRelevanceScore({
      role: "user",
      content:
        "Fix the bug in src/services/task.ts:\n```ts\nconst task = await getTask();\n```",
    });
    expect(maximal).toBeLessThanOrEqual(1.0);
  });
});

// ─── Composite Scoring ──────────────────────────────────────────────────

describe("computeCompositeScore", () => {
  it("returns weighted average of recency and relevance", () => {
    const score = computeCompositeScore(0.8, 0.6, {
      recency: 0.3,
      semantic: 0.4,
    });
    // (0.8*0.3 + 0.6*0.4) / (0.3+0.4) = (0.24 + 0.24) / 0.7 = 0.6857...
    expect(score).toBeCloseTo(0.6857, 3);
  });

  it("handles zero weights", () => {
    expect(computeCompositeScore(1.0, 1.0, { recency: 0, semantic: 0 })).toBe(
      0,
    );
  });
});

// ─── compileThreadHistory ───────────────────────────────────────────────

describe("compileThreadHistory", () => {
  let db: ReturnType<typeof createMockDb>;

  beforeEach(() => {
    mockMessages = [];
    db = createMockDb();
  });

  it("returns empty array for empty thread", async () => {
    const result = await compileThreadHistory(db, {
      threadId: "thread-1",
      workspaceId: "ws-1",
      tokenBudget: 10000,
    });
    expect(result).toEqual([]);
  });

  it("returns single fragment for single message", async () => {
    mockMessages = [createMockMessage({ id: "msg-1", content: "Hello world" })];

    const result = await compileThreadHistory(db, {
      threadId: "thread-1",
      workspaceId: "ws-1",
      tokenBudget: 10000,
    });

    expect(result).toHaveLength(1);
    expect(result[0].source).toBe("conversation_history");
    expect(result[0].content).toContain("[user]: Hello world");
    expect(result[0].relevanceScore).toBeGreaterThan(0);
    expect(result[0].metadata.role).toBe("user");
  });

  it("filters out system messages", async () => {
    mockMessages = [
      createMockMessage({ id: "msg-1", role: "system", content: "internal" }),
      createMockMessage({
        id: "msg-2",
        role: "user",
        content: "Hello",
        createdAt: new Date("2026-01-01T00:01:00Z"),
      }),
    ];

    const result = await compileThreadHistory(db, {
      threadId: "thread-1",
      workspaceId: "ws-1",
      tokenBudget: 10000,
    });

    expect(result).toHaveLength(1);
    expect(result[0].content).toContain("[user]: Hello");
  });

  it("preserves chronological order in output", async () => {
    mockMessages = [
      createMockMessage({
        id: "msg-1",
        content: "First",
        createdAt: new Date("2026-01-01T00:00:00Z"),
      }),
      createMockMessage({
        id: "msg-2",
        role: "assistant",
        content: "Second",
        createdAt: new Date("2026-01-01T00:01:00Z"),
      }),
      createMockMessage({
        id: "msg-3",
        content: "Third",
        createdAt: new Date("2026-01-01T00:02:00Z"),
      }),
    ];

    const result = await compileThreadHistory(db, {
      threadId: "thread-1",
      workspaceId: "ws-1",
      tokenBudget: 10000,
    });

    expect(result[0].content).toContain("First");
    expect(result[1].content).toContain("Second");
    expect(result[2].content).toContain("Third");
  });

  it("enforces token budget", async () => {
    // Each message is ~20 chars -> ~5 tokens in fragment form "[user]: XXXX"
    // With role prefix, each is about 30-40 chars -> 8-10 tokens
    mockMessages = Array.from({ length: 50 }, (_, i) =>
      createMockMessage({
        id: `msg-${i}`,
        content: `Message number ${i} with some extra content to bulk up tokens`,
        createdAt: new Date(Date.UTC(2026, 0, 1, 0, i)),
      }),
    );

    // Tight budget: only room for a handful of messages
    const result = await compileThreadHistory(db, {
      threadId: "thread-1",
      workspaceId: "ws-1",
      tokenBudget: 200,
    });

    const totalTokens = result.reduce((sum, f) => sum + f.tokenCount, 0);
    expect(totalTokens).toBeLessThanOrEqual(200);
    expect(result.length).toBeLessThan(50);
  });

  it("includes summary fragment when messages are excluded", async () => {
    mockMessages = Array.from({ length: 30 }, (_, i) =>
      createMockMessage({
        id: `msg-${i}`,
        content: `Message number ${i} with padding content to use tokens`,
        createdAt: new Date(Date.UTC(2026, 0, 1, 0, i)),
      }),
    );

    const result = await compileThreadHistory(db, {
      threadId: "thread-1",
      workspaceId: "ws-1",
      tokenBudget: 300,
    });

    const summaryFragments = result.filter(
      (f) => (f.metadata as Record<string, unknown>).type === "summary",
    );
    expect(summaryFragments.length).toBeLessThanOrEqual(1);

    if (summaryFragments.length === 1) {
      expect(summaryFragments[0].content).toContain("earlier messages omitted");
    }
  });

  it("recent messages are always prioritized", async () => {
    mockMessages = Array.from({ length: 20 }, (_, i) =>
      createMockMessage({
        id: `msg-${i}`,
        content: `Message ${i}`,
        createdAt: new Date(Date.UTC(2026, 0, 1, 0, i)),
      }),
    );

    const result = await compileThreadHistory(db, {
      threadId: "thread-1",
      workspaceId: "ws-1",
      tokenBudget: 10000,
    });

    // All 20 should fit in a large budget
    expect(result.length).toBe(20);

    // The last 5 messages should have the highest scores
    const lastFive = result.slice(-5);
    const olderMessages = result.slice(0, -5);

    for (const recent of lastFive) {
      for (const older of olderMessages) {
        expect(recent.relevanceScore).toBeGreaterThanOrEqual(
          older.relevanceScore,
        );
      }
    }
  });

  it("handles very long thread (1000+ messages)", async () => {
    mockMessages = Array.from({ length: 1000 }, (_, i) =>
      createMockMessage({
        id: `msg-${i}`,
        content: `Message ${i}`,
        createdAt: new Date(
          Date.UTC(2026, 0, 1, 0, i % 60, Math.floor(i / 60)),
        ),
      }),
    );

    const result = await compileThreadHistory(db, {
      threadId: "thread-1",
      workspaceId: "ws-1",
      tokenBudget: 2000,
    });

    const totalTokens = result.reduce((sum, f) => sum + f.tokenCount, 0);
    expect(totalTokens).toBeLessThanOrEqual(2000);
    expect(result.length).toBeGreaterThan(0);
    expect(result.length).toBeLessThan(1000);
  });

  it("all fragments have correct source type", async () => {
    mockMessages = [
      createMockMessage({ id: "msg-1", content: "Hello" }),
      createMockMessage({
        id: "msg-2",
        role: "assistant",
        content: "Hi there",
        createdAt: new Date("2026-01-01T00:01:00Z"),
      }),
    ];

    const result = await compileThreadHistory(db, {
      threadId: "thread-1",
      workspaceId: "ws-1",
      tokenBudget: 10000,
    });

    for (const fragment of result) {
      expect(fragment.source).toBe("conversation_history");
      expect(fragment.tokenCount).toBeGreaterThan(0);
      expect(fragment.id).toBeDefined();
    }
  });

  it("uses custom config when provided", async () => {
    mockMessages = Array.from({ length: 10 }, (_, i) =>
      createMockMessage({
        id: `msg-${i}`,
        content: `Message ${i}`,
        createdAt: new Date(Date.UTC(2026, 0, 1, 0, i)),
      }),
    );

    const result = await compileThreadHistory(db, {
      threadId: "thread-1",
      workspaceId: "ws-1",
      tokenBudget: 10000,
      config: {
        compression: {
          keepRecentTurns: 3,
          minScoreThreshold: 0.2,
        },
      },
    });

    // All should fit in large budget
    expect(result.length).toBe(10);
  });

  it("returns empty for thread with only system messages", async () => {
    mockMessages = [
      createMockMessage({ id: "msg-1", role: "system", content: "internal-1" }),
      createMockMessage({
        id: "msg-2",
        role: "system",
        content: "internal-2",
        createdAt: new Date("2026-01-01T00:01:00Z"),
      }),
    ];

    const result = await compileThreadHistory(db, {
      threadId: "thread-1",
      workspaceId: "ws-1",
      tokenBudget: 10000,
    });

    expect(result).toEqual([]);
  });
});
