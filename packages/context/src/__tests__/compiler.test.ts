import { describe, it, expect, beforeEach } from "vitest";
import { ContextCompiler } from "../compiler.js";
import type {
  ContextChunk,
  ContextSource,
  LlmRanker,
  TaskContext,
} from "../types.js";
import { createContextCache } from "../cache.js";

function makeTask(overrides?: Partial<TaskContext>): TaskContext {
  return {
    taskId: "task-001",
    title: "Add user authentication",
    description: "Implement JWT-based authentication for the API",
    projectId: "proj-001",
    projectPath: "/tmp/test-project",
    ...overrides,
  };
}

function makeSource(
  name: string,
  chunks: ContextChunk[],
): ContextSource {
  return {
    name,
    async gather(_task: TaskContext): Promise<ContextChunk[]> {
      return chunks;
    },
  };
}

function makeChunk(
  source: string,
  content: string,
  tokenEstimate: number,
  metadata: Record<string, unknown> = {},
): ContextChunk {
  return { source, content, tokenEstimate, metadata };
}

function makeNoopRanker(): LlmRanker {
  return {
    async rank(
      _task: TaskContext,
      chunks: ContextChunk[],
    ): Promise<ContextChunk[]> {
      return chunks.map((c) => ({ ...c, relevance: 0.5 }));
    },
  };
}

function makeOrderedRanker(): LlmRanker {
  return {
    async rank(
      _task: TaskContext,
      chunks: ContextChunk[],
    ): Promise<ContextChunk[]> {
      // Assign decreasing relevance so first chunk is most relevant
      return chunks.map((c, i) => ({
        ...c,
        relevance: 1 - i * 0.1,
      }));
    },
  };
}

describe("ContextCompiler", () => {
  let sources: Map<string, ContextSource>;

  beforeEach(() => {
    sources = new Map();
  });

  it("compiles context from multiple sources", async () => {
    sources.set(
      "source-a",
      makeSource("source-a", [
        makeChunk("source-a", "Content from A", 100),
      ]),
    );
    sources.set(
      "source-b",
      makeSource("source-b", [
        makeChunk("source-b", "Content from B", 100),
      ]),
    );

    const compiler = new ContextCompiler(
      sources,
      { llmRanking: false },
      makeNoopRanker(),
    );
    const result = await compiler.compile(makeTask());

    expect(result.chunks).toHaveLength(2);
    expect(result.sources).toContain("source-a");
    expect(result.sources).toContain("source-b");
    expect(result.systemPrompt).toContain("Content from A");
    expect(result.systemPrompt).toContain("Content from B");
    expect(result.totalTokens).toBe(200);
    expect(result.cacheKey).toBeTruthy();
    expect(result.compiledAt).toBeInstanceOf(Date);
  });

  it("respects token budget and selects highest relevance chunks", async () => {
    sources.set(
      "source-a",
      makeSource("source-a", [
        makeChunk("source-a", "High relevance", 300),
        makeChunk("source-a", "Low relevance", 300),
        makeChunk("source-a", "Medium relevance", 300),
      ]),
    );

    const compiler = new ContextCompiler(
      sources,
      { maxTokens: 500, llmRanking: false },
      makeOrderedRanker(),
    );

    const result = await compiler.compile(makeTask());

    // With budget of 500 and each chunk at 300, only 1 should fit
    expect(result.chunks).toHaveLength(1);
    expect(result.totalTokens).toBe(300);
    // The ordered ranker gives first chunk highest relevance
    expect(result.chunks[0]?.content).toBe("High relevance");
  });

  it("includes task info in system prompt", async () => {
    sources.set("source-a", makeSource("source-a", []));

    const compiler = new ContextCompiler(
      sources,
      { llmRanking: false },
      makeNoopRanker(),
    );

    const task = makeTask({
      title: "Fix login bug",
      description: "The login form crashes on empty email",
      fileScope: ["src/auth.ts", "src/login.tsx"],
      role: "worker",
    });

    const result = await compiler.compile(task);

    expect(result.systemPrompt).toContain("Fix login bug");
    expect(result.systemPrompt).toContain("The login form crashes on empty email");
    expect(result.systemPrompt).toContain("src/auth.ts");
    expect(result.systemPrompt).toContain("Role: worker");
  });

  it("returns cached result on second compile", async () => {
    let gatherCount = 0;
    sources.set("source-a", {
      name: "source-a",
      async gather(_task: TaskContext): Promise<ContextChunk[]> {
        gatherCount++;
        return [makeChunk("source-a", "Content", 100)];
      },
    });

    const compiler = new ContextCompiler(
      sources,
      { llmRanking: false, cacheTtlMs: 60_000 },
      makeNoopRanker(),
    );

    const task = makeTask();
    const result1 = await compiler.compile(task);
    const result2 = await compiler.compile(task);

    expect(gatherCount).toBe(1); // Should not gather twice
    expect(result1.cacheKey).toBe(result2.cacheKey);
    expect(result1.compiledAt).toBe(result2.compiledAt);
  });

  it("invalidate clears cached result", async () => {
    let gatherCount = 0;
    sources.set("source-a", {
      name: "source-a",
      async gather(_task: TaskContext): Promise<ContextChunk[]> {
        gatherCount++;
        return [makeChunk("source-a", "Content", 100)];
      },
    });

    const compiler = new ContextCompiler(
      sources,
      { llmRanking: false, cacheTtlMs: 60_000 },
      makeNoopRanker(),
    );

    const task = makeTask();
    await compiler.compile(task);
    expect(gatherCount).toBe(1);

    compiler.invalidate(task.taskId, task.projectId);
    await compiler.compile(task);
    expect(gatherCount).toBe(2);
  });

  it("handles source failures gracefully", async () => {
    sources.set("good-source", makeSource("good-source", [
      makeChunk("good-source", "Good content", 100),
    ]));
    sources.set("bad-source", {
      name: "bad-source",
      async gather(_task: TaskContext): Promise<ContextChunk[]> {
        throw new Error("Source failed");
      },
    });

    const compiler = new ContextCompiler(
      sources,
      { llmRanking: false },
      makeNoopRanker(),
    );

    const result = await compiler.compile(makeTask());

    expect(result.chunks).toHaveLength(1);
    expect(result.chunks[0]?.source).toBe("good-source");
  });

  it("filters sources by options.sources list", async () => {
    sources.set(
      "included",
      makeSource("included", [
        makeChunk("included", "Included content", 100),
      ]),
    );
    sources.set(
      "excluded",
      makeSource("excluded", [
        makeChunk("excluded", "Excluded content", 100),
      ]),
    );

    const compiler = new ContextCompiler(
      sources,
      { sources: ["included"], llmRanking: false },
      makeNoopRanker(),
    );

    const result = await compiler.compile(makeTask());

    expect(result.chunks).toHaveLength(1);
    expect(result.chunks[0]?.source).toBe("included");
    expect(result.sources).not.toContain("excluded");
  });

  it("uses provided cache instance", async () => {
    sources.set("s", makeSource("s", [makeChunk("s", "Content", 50)]));

    const cache = createContextCache(60_000);
    const compiler = new ContextCompiler(
      sources,
      { llmRanking: false },
      makeNoopRanker(),
      cache,
    );

    const task = makeTask();
    const result = await compiler.compile(task);

    // Verify the cache was populated
    const cachedResult = cache.get(result.cacheKey);
    expect(cachedResult).toBeDefined();
    expect(cachedResult?.systemPrompt).toBe(result.systemPrompt);
  });

  it("clearCache empties all cached results", async () => {
    let gatherCount = 0;
    sources.set("s", {
      name: "s",
      async gather(_task: TaskContext): Promise<ContextChunk[]> {
        gatherCount++;
        return [makeChunk("s", "Content", 50)];
      },
    });

    const compiler = new ContextCompiler(
      sources,
      { llmRanking: false },
      makeNoopRanker(),
    );

    await compiler.compile(makeTask());
    expect(gatherCount).toBe(1);

    compiler.clearCache();
    await compiler.compile(makeTask());
    expect(gatherCount).toBe(2);
  });

  it("handles empty sources map", async () => {
    const compiler = new ContextCompiler(
      new Map(),
      { llmRanking: false },
      makeNoopRanker(),
    );

    const result = await compiler.compile(makeTask());

    expect(result.chunks).toHaveLength(0);
    expect(result.totalTokens).toBe(0);
    expect(result.sources).toHaveLength(0);
    expect(result.systemPrompt).toContain("Add user authentication");
  });
});
