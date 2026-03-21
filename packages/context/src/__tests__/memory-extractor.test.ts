import { describe, it, expect } from "vitest";
import { parseMemoryResponse, extractMemories, type LlmCaller } from "../memory/extractor.js";
import { createInMemoryMemoryStore } from "../memory/store.js";

describe("parseMemoryResponse", () => {
  it("parses a valid JSON array of memories", () => {
    const response = `Here are the extracted memories:
[
  { "category": "gotcha", "content": "tsx does not hot reload", "confidence": 0.9 },
  { "category": "convention", "content": "Use .js extensions in imports", "confidence": 0.85 }
]`;

    const memories = parseMemoryResponse(response);

    expect(memories).toHaveLength(2);
    expect(memories[0]?.category).toBe("gotcha");
    expect(memories[0]?.content).toBe("tsx does not hot reload");
    expect(memories[0]?.confidence).toBe(0.9);
    expect(memories[1]?.category).toBe("convention");
  });

  it("handles response with no JSON array", () => {
    const response = "I couldn't find any durable knowledge in this session.";
    const memories = parseMemoryResponse(response);
    expect(memories).toHaveLength(0);
  });

  it("handles empty array", () => {
    const response = "[]";
    const memories = parseMemoryResponse(response);
    expect(memories).toHaveLength(0);
  });

  it("filters out invalid categories", () => {
    const response = `[
      { "category": "invalid_cat", "content": "Something", "confidence": 0.5 },
      { "category": "gotcha", "content": "Valid one", "confidence": 0.7 }
    ]`;

    const memories = parseMemoryResponse(response);
    expect(memories).toHaveLength(1);
    expect(memories[0]?.category).toBe("gotcha");
  });

  it("filters out entries with empty content", () => {
    const response = `[
      { "category": "gotcha", "content": "", "confidence": 0.5 },
      { "category": "gotcha", "content": "  ", "confidence": 0.5 }
    ]`;

    const memories = parseMemoryResponse(response);
    expect(memories).toHaveLength(0);
  });

  it("clamps confidence to 0-1 range", () => {
    const response = `[
      { "category": "gotcha", "content": "Low", "confidence": -0.5 },
      { "category": "gotcha", "content": "High", "confidence": 1.5 }
    ]`;

    const memories = parseMemoryResponse(response);
    expect(memories[0]?.confidence).toBe(0);
    expect(memories[1]?.confidence).toBe(1);
  });

  it("defaults confidence to 0.5 when not a number", () => {
    const response = `[
      { "category": "gotcha", "content": "No confidence", "no_confidence": true }
    ]`;

    const memories = parseMemoryResponse(response);
    expect(memories[0]?.confidence).toBe(0.5);
  });

  it("handles malformed JSON gracefully", () => {
    const response = `[{ "category": "gotcha", "content": "broken`;
    const memories = parseMemoryResponse(response);
    expect(memories).toHaveLength(0);
  });

  it("accepts all valid categories", () => {
    const categories = [
      "gotcha",
      "convention",
      "pattern",
      "architecture",
      "environment",
      "preference",
    ];

    const items = categories.map((c) => ({
      category: c,
      content: `Memory for ${c}`,
      confidence: 0.8,
    }));

    const response = JSON.stringify(items);
    const memories = parseMemoryResponse(response);
    expect(memories).toHaveLength(6);
  });
});

describe("extractMemories", () => {
  it("extracts and stores new memories", async () => {
    const store = createInMemoryMemoryStore();
    const llm: LlmCaller = {
      async call(_prompt: string) {
        return `[
          { "category": "gotcha", "content": "Port 4567 must be free before starting daemon", "confidence": 0.9 }
        ]`;
      },
    };

    const transcript = "[agent] Starting daemon...\n[agent] Port 4567 already in use!";
    const result = await extractMemories(transcript, "proj-1", "sess-1", store, llm);

    expect(result).toHaveLength(1);
    expect(result[0]?.category).toBe("gotcha");

    // Verify it was stored
    const stored = await store.getByProject("proj-1");
    expect(stored).toHaveLength(1);
    expect(stored[0]?.content).toBe("Port 4567 must be free before starting daemon");
  });

  it("deduplicates against existing memories", async () => {
    const store = createInMemoryMemoryStore();

    // Pre-populate with existing memory
    await store.create({
      projectId: "proj-1",
      category: "gotcha",
      content: "Port 4567 must be free before starting daemon",
      confidence: 0.8,
      source: "sess-0",
    });

    const llm: LlmCaller = {
      async call(_prompt: string) {
        return `[
          { "category": "gotcha", "content": "Port 4567 must be free before starting daemon", "confidence": 0.9 }
        ]`;
      },
    };

    const result = await extractMemories("transcript", "proj-1", "sess-1", store, llm);

    // Should not create duplicate -- instead bumps hit count
    expect(result).toHaveLength(0);
    const stored = await store.getByProject("proj-1");
    expect(stored).toHaveLength(1);
    expect(stored[0]?.hitCount).toBe(1); // Bumped from 0 to 1
  });

  it("returns empty for empty transcript", async () => {
    const store = createInMemoryMemoryStore();
    const llm: LlmCaller = {
      async call(_prompt: string) {
        return "[]";
      },
    };

    const result = await extractMemories("", "proj-1", "sess-1", store, llm);
    expect(result).toHaveLength(0);
  });

  it("handles LLM failure gracefully", async () => {
    const store = createInMemoryMemoryStore();
    const llm: LlmCaller = {
      async call(_prompt: string) {
        throw new Error("LLM unavailable");
      },
    };

    await expect(
      extractMemories("some transcript", "proj-1", "sess-1", store, llm),
    ).rejects.toThrow("LLM unavailable");
  });
});

describe("InMemoryMemoryStore", () => {
  it("creates and retrieves memories", async () => {
    const store = createInMemoryMemoryStore();
    const mem = await store.create({
      projectId: "proj-1",
      category: "pattern",
      content: "Use factory functions over classes",
      confidence: 0.85,
      source: "sess-1",
    });

    expect(mem.id).toBeTruthy();
    expect(mem.hitCount).toBe(0);

    const byId = await store.getById(mem.id);
    expect(byId?.content).toBe("Use factory functions over classes");
  });

  it("filters by project and excludes superseded", async () => {
    const store = createInMemoryMemoryStore();

    const mem1 = await store.create({
      projectId: "proj-1",
      category: "gotcha",
      content: "Memory 1",
      confidence: 0.5,
      source: "sess-1",
    });

    await store.create({
      projectId: "proj-1",
      category: "gotcha",
      content: "Memory 2",
      confidence: 0.5,
      source: "sess-2",
    });

    await store.create({
      projectId: "proj-2",
      category: "gotcha",
      content: "Other project",
      confidence: 0.5,
      source: "sess-3",
    });

    // Supersede mem1
    await store.supersede(mem1.id, "new-id");

    const result = await store.getByProject("proj-1");
    expect(result).toHaveLength(1);
    expect(result[0]?.content).toBe("Memory 2");
  });

  it("increments hit count", async () => {
    const store = createInMemoryMemoryStore();
    const mem = await store.create({
      projectId: "proj-1",
      category: "convention",
      content: "Always use strict mode",
      confidence: 0.9,
      source: "sess-1",
    });

    await store.incrementHitCount(mem.id);
    await store.incrementHitCount(mem.id);

    const updated = await store.getById(mem.id);
    expect(updated?.hitCount).toBe(2);
  });

  it("sorts by hit count descending", async () => {
    const store = createInMemoryMemoryStore();

    const low = await store.create({
      projectId: "proj-1",
      category: "pattern",
      content: "Low hits",
      confidence: 0.5,
      source: "sess-1",
    });

    const high = await store.create({
      projectId: "proj-1",
      category: "pattern",
      content: "High hits",
      confidence: 0.5,
      source: "sess-2",
    });

    await store.incrementHitCount(high.id);
    await store.incrementHitCount(high.id);
    await store.incrementHitCount(low.id);

    const result = await store.getByProject("proj-1");
    expect(result[0]?.content).toBe("High hits");
    expect(result[1]?.content).toBe("Low hits");
  });
});
