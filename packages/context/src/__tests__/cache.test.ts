import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createContextCache, buildCacheKey } from "../cache.js";
import type { CompiledContext } from "../types.js";

function makeCompiledContext(
  overrides?: Partial<CompiledContext>,
): CompiledContext {
  return {
    systemPrompt: "You are an agent",
    chunks: [],
    totalTokens: 100,
    sources: ["codebase"],
    compiledAt: new Date(),
    cacheKey: "test-key",
    ...overrides,
  };
}

describe("createContextCache", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("stores and retrieves values", () => {
    const cache = createContextCache(60_000);
    const ctx = makeCompiledContext();

    cache.set("key-1", ctx);
    const result = cache.get("key-1");

    expect(result).toBeDefined();
    expect(result?.systemPrompt).toBe("You are an agent");
  });

  it("returns undefined for missing keys", () => {
    const cache = createContextCache(60_000);
    expect(cache.get("nonexistent")).toBeUndefined();
  });

  it("expires entries after TTL", () => {
    const cache = createContextCache(5_000); // 5 seconds
    const ctx = makeCompiledContext();

    cache.set("key-1", ctx);
    expect(cache.get("key-1")).toBeDefined();

    // Advance time past TTL
    vi.advanceTimersByTime(6_000);
    expect(cache.get("key-1")).toBeUndefined();
  });

  it("invalidate removes a specific key", () => {
    const cache = createContextCache(60_000);
    cache.set("key-1", makeCompiledContext());
    cache.set("key-2", makeCompiledContext());

    cache.invalidate("key-1");

    expect(cache.get("key-1")).toBeUndefined();
    expect(cache.get("key-2")).toBeDefined();
  });

  it("clear removes all entries", () => {
    const cache = createContextCache(60_000);
    cache.set("key-1", makeCompiledContext());
    cache.set("key-2", makeCompiledContext());

    cache.clear();

    expect(cache.get("key-1")).toBeUndefined();
    expect(cache.get("key-2")).toBeUndefined();
  });

  it("overwrites existing key with new value", () => {
    const cache = createContextCache(60_000);
    cache.set("key-1", makeCompiledContext({ totalTokens: 100 }));
    cache.set("key-1", makeCompiledContext({ totalTokens: 200 }));

    const result = cache.get("key-1");
    expect(result?.totalTokens).toBe(200);
  });
});

describe("buildCacheKey", () => {
  it("produces deterministic keys", () => {
    const key1 = buildCacheKey("task-1", "proj-1", ["codebase", "git"]);
    const key2 = buildCacheKey("task-1", "proj-1", ["codebase", "git"]);
    expect(key1).toBe(key2);
  });

  it("sorts source names for consistency", () => {
    const key1 = buildCacheKey("task-1", "proj-1", ["git", "codebase"]);
    const key2 = buildCacheKey("task-1", "proj-1", ["codebase", "git"]);
    expect(key1).toBe(key2);
  });

  it("produces different keys for different tasks", () => {
    const key1 = buildCacheKey("task-1", "proj-1", ["codebase"]);
    const key2 = buildCacheKey("task-2", "proj-1", ["codebase"]);
    expect(key1).not.toBe(key2);
  });

  it("produces different keys for different projects", () => {
    const key1 = buildCacheKey("task-1", "proj-1", ["codebase"]);
    const key2 = buildCacheKey("task-1", "proj-2", ["codebase"]);
    expect(key1).not.toBe(key2);
  });

  it("produces different keys for different source sets", () => {
    const key1 = buildCacheKey("task-1", "proj-1", ["codebase"]);
    const key2 = buildCacheKey("task-1", "proj-1", ["codebase", "git"]);
    expect(key1).not.toBe(key2);
  });
});
