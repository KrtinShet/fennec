import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  ContextCache,
  generateCacheKey,
  invalidateThreadCache,
  invalidateTaskCache,
  invalidateWorkspaceCache,
  type RedisClient,
  type CacheKeyParams,
} from "../../services/context-pipeline/context-cache";
import type { ContextPacket, ContextTelemetry } from "@fennec/types";

// ─── Test Helpers ────────────────────────────────────────────────────────

function createMockRedis(overrides?: Partial<RedisClient>): RedisClient {
  const store = new Map<string, { value: string; expiresAt?: number }>();

  return {
    get: vi.fn(async (key: string) => {
      const entry = store.get(key);
      if (!entry) return null;
      if (entry.expiresAt && Date.now() > entry.expiresAt) {
        store.delete(key);
        return null;
      }
      return entry.value;
    }),
    set: vi.fn(async (key: string, value: string, ..._args: unknown[]) => {
      const ttlArg = _args.find(
        (_, i) =>
          typeof _args[i - 1] === "string" &&
          (_args[i - 1] as string).toUpperCase() === "EX",
      );
      const expiresAt =
        typeof ttlArg === "number" ? Date.now() + ttlArg * 1000 : undefined;
      store.set(key, { value, expiresAt });
      return "OK";
    }),
    del: vi.fn(async (...keys: string[]) => {
      let count = 0;
      for (const key of keys) {
        if (store.delete(key)) count++;
      }
      return count;
    }),
    keys: vi.fn(async (_pattern: string) => {
      return Array.from(store.keys());
    }),
    ...overrides,
  };
}

function createMockPacket(overrides?: Partial<ContextPacket>): ContextPacket {
  const telemetry: ContextTelemetry = {
    totalDurationMs: 50,
    stageDurations: {
      gather: 10,
      rank: 10,
      compress: 10,
      format: 10,
      budget: 10,
    },
    tokenBreakdown: {
      conversation_history: 100,
      task_details: 50,
      workspace_identity: 30,
      persona: 20,
      skills: 40,
      knowledge_docs: 0,
      project_context: 10,
      sprint_context: 0,
      codebase_snippets: 0,
      mcp_tools: 0,
    },
    cacheHit: false,
    cacheKey: null,
    itemsGathered: 10,
    itemsIncluded: 8,
    itemsExcluded: 2,
    compressionRatio: 0.85,
  };

  return {
    fragments: [
      {
        id: "frag-1",
        source: "conversation_history",
        content: "[user]: Hello world",
        tokenCount: 5,
        relevanceScore: 0.9,
        metadata: { role: "user" },
      },
    ],
    totalTokens: 250,
    budgetUsed: 0.25,
    cacheKey: "test-key",
    compiledAt: new Date("2026-02-19T10:00:00Z"),
    telemetry,
    ...overrides,
  };
}

const defaultKeyParams: CacheKeyParams = {
  threadId: "thread-abc",
  messageCount: 10,
  latestMessageId: "msg-xyz",
  configVersion: "1.0.0",
};

// ─── generateCacheKey ────────────────────────────────────────────────────

describe("generateCacheKey", () => {
  it("produces a deterministic hash for the same inputs", () => {
    const key1 = generateCacheKey(defaultKeyParams);
    const key2 = generateCacheKey(defaultKeyParams);
    expect(key1).toBe(key2);
  });

  it("produces different keys for different thread IDs", () => {
    const key1 = generateCacheKey(defaultKeyParams);
    const key2 = generateCacheKey({
      ...defaultKeyParams,
      threadId: "thread-other",
    });
    expect(key1).not.toBe(key2);
  });

  it("produces different keys for different message counts", () => {
    const key1 = generateCacheKey(defaultKeyParams);
    const key2 = generateCacheKey({ ...defaultKeyParams, messageCount: 11 });
    expect(key1).not.toBe(key2);
  });

  it("produces different keys for different latest message IDs", () => {
    const key1 = generateCacheKey(defaultKeyParams);
    const key2 = generateCacheKey({
      ...defaultKeyParams,
      latestMessageId: "msg-other",
    });
    expect(key1).not.toBe(key2);
  });

  it("produces different keys for different config versions", () => {
    const key1 = generateCacheKey(defaultKeyParams);
    const key2 = generateCacheKey({
      ...defaultKeyParams,
      configVersion: "2.0.0",
    });
    expect(key1).not.toBe(key2);
  });

  it("includes task ID in the hash when provided", () => {
    const keyWithout = generateCacheKey(defaultKeyParams);
    const keyWith = generateCacheKey({ ...defaultKeyParams, taskId: "task-1" });
    expect(keyWithout).not.toBe(keyWith);
  });

  it("includes task updatedAt in the hash when provided", () => {
    const key1 = generateCacheKey({
      ...defaultKeyParams,
      taskId: "task-1",
      taskUpdatedAt: new Date("2026-02-19T10:00:00Z"),
    });
    const key2 = generateCacheKey({
      ...defaultKeyParams,
      taskId: "task-1",
      taskUpdatedAt: new Date("2026-02-19T11:00:00Z"),
    });
    expect(key1).not.toBe(key2);
  });

  it("starts with the cache key prefix", () => {
    const key = generateCacheKey(defaultKeyParams);
    expect(key).toMatch(/^fennec:ctx:/);
  });

  it("is a valid hex hash after prefix", () => {
    const key = generateCacheKey(defaultKeyParams);
    const hash = key.replace("fennec:ctx:", "");
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
  });
});

// ─── ContextCache.get / set ──────────────────────────────────────────────

describe("ContextCache", () => {
  let redis: RedisClient;
  let cache: ContextCache;

  beforeEach(() => {
    redis = createMockRedis();
    cache = new ContextCache(redis);
  });

  describe("get", () => {
    it("returns null for a cache miss", async () => {
      const result = await cache.get("nonexistent-key");
      expect(result).toBeNull();
    });

    it("returns the packet for a cache hit", async () => {
      const packet = createMockPacket();
      await cache.set("test-key", packet);
      const result = await cache.get("test-key");

      expect(result).not.toBeNull();
      expect(result!.totalTokens).toBe(250);
      expect(result!.fragments).toHaveLength(1);
      expect(result!.fragments[0].content).toBe("[user]: Hello world");
    });

    it("restores compiledAt as a Date object", async () => {
      const packet = createMockPacket();
      await cache.set("test-key", packet);
      const result = await cache.get("test-key");

      expect(result!.compiledAt).toBeInstanceOf(Date);
      expect(result!.compiledAt.toISOString()).toBe("2026-02-19T10:00:00.000Z");
    });

    it("returns null and increments errors when Redis throws", async () => {
      const failRedis = createMockRedis({
        get: vi.fn(async () => {
          throw new Error("Connection refused");
        }),
      });
      const failCache = new ContextCache(failRedis);

      const result = await failCache.get("any-key");
      expect(result).toBeNull();

      const stats = failCache.getCacheStats();
      expect(stats.errors).toBe(1);
    });

    it("returns null when stored JSON is malformed", async () => {
      const badRedis = createMockRedis({
        get: vi.fn(async () => "not-valid-json{{{"),
      });
      const badCache = new ContextCache(badRedis);

      const result = await badCache.get("bad-key");
      expect(result).toBeNull();

      const stats = badCache.getCacheStats();
      expect(stats.errors).toBe(1);
    });
  });

  describe("set", () => {
    it("stores the packet in Redis with default TTL", async () => {
      const packet = createMockPacket();
      await cache.set("test-key", packet);

      expect(redis.set).toHaveBeenCalledWith(
        "test-key",
        expect.any(String),
        "EX",
        300,
      );
    });

    it("uses custom TTL when provided", async () => {
      const packet = createMockPacket();
      await cache.set("test-key", packet, 60);

      expect(redis.set).toHaveBeenCalledWith(
        "test-key",
        expect.any(String),
        "EX",
        60,
      );
    });

    it("uses custom default TTL from constructor", async () => {
      const customCache = new ContextCache(redis, { ttlSeconds: 120 });
      const packet = createMockPacket();
      await customCache.set("test-key", packet);

      expect(redis.set).toHaveBeenCalledWith(
        "test-key",
        expect.any(String),
        "EX",
        120,
      );
    });

    it("silently handles Redis errors during set", async () => {
      const failRedis = createMockRedis({
        set: vi.fn(async () => {
          throw new Error("Connection refused");
        }),
      });
      const failCache = new ContextCache(failRedis);

      // Should not throw
      await expect(
        failCache.set("key", createMockPacket()),
      ).resolves.toBeUndefined();

      const stats = failCache.getCacheStats();
      expect(stats.errors).toBe(1);
    });
  });

  describe("invalidate", () => {
    it("deletes a single key", async () => {
      const packet = createMockPacket();
      await cache.set("key-1", packet);

      await cache.invalidate("key-1");
      const result = await cache.get("key-1");
      expect(result).toBeNull();
    });

    it("silently handles Redis errors during invalidate", async () => {
      const failRedis = createMockRedis({
        del: vi.fn(async () => {
          throw new Error("Connection refused");
        }),
      });
      const failCache = new ContextCache(failRedis);

      await expect(failCache.invalidate("key")).resolves.toBeUndefined();
      expect(failCache.getCacheStats().errors).toBe(1);
    });
  });

  describe("invalidatePattern", () => {
    it("deletes all matching keys", async () => {
      const packet = createMockPacket();
      await cache.set("fennec:ctx:aaa", packet);
      await cache.set("fennec:ctx:bbb", packet);

      await cache.invalidatePattern("fennec:ctx:*");

      expect(redis.keys).toHaveBeenCalled();
      expect(redis.del).toHaveBeenCalled();
    });

    it("does nothing when no keys match", async () => {
      await cache.invalidatePattern("fennec:ctx:*");
      // del should not have been called because keys returns empty array
      expect(redis.del).not.toHaveBeenCalled();
    });

    it("silently handles Redis errors during pattern invalidation", async () => {
      const failRedis = createMockRedis({
        keys: vi.fn(async () => {
          throw new Error("Connection refused");
        }),
      });
      const failCache = new ContextCache(failRedis);

      await expect(failCache.invalidatePattern("*")).resolves.toBeUndefined();
      expect(failCache.getCacheStats().errors).toBe(1);
    });
  });

  describe("compression", () => {
    it("compresses large payloads before storage", async () => {
      // Create a packet with large content (>64KB)
      const largeContent = "x".repeat(70_000);
      const packet = createMockPacket({
        fragments: [
          {
            id: "large-frag",
            source: "conversation_history",
            content: largeContent,
            tokenCount: 17500,
            relevanceScore: 0.9,
            metadata: {},
          },
        ],
      });

      await cache.set("large-key", packet);

      // Verify the stored value starts with "gz:" prefix
      const setCall = (redis.set as ReturnType<typeof vi.fn>).mock.calls[0];
      const storedValue = setCall[1] as string;
      expect(storedValue).toMatch(/^gz:/);
    });

    it("correctly decompresses on retrieval", async () => {
      const largeContent = "y".repeat(70_000);
      const packet = createMockPacket({
        fragments: [
          {
            id: "large-frag",
            source: "conversation_history",
            content: largeContent,
            tokenCount: 17500,
            relevanceScore: 0.9,
            metadata: {},
          },
        ],
      });

      await cache.set("large-key", packet);
      const result = await cache.get("large-key");

      expect(result).not.toBeNull();
      expect(result!.fragments[0].content).toBe(largeContent);
    });

    it("does not compress small payloads", async () => {
      const packet = createMockPacket();
      await cache.set("small-key", packet);

      const setCall = (redis.set as ReturnType<typeof vi.fn>).mock.calls[0];
      const storedValue = setCall[1] as string;
      expect(storedValue).not.toMatch(/^gz:/);
    });
  });

  describe("stats", () => {
    it("tracks hits correctly", async () => {
      const packet = createMockPacket();
      await cache.set("key", packet);
      await cache.get("key");
      await cache.get("key");

      const stats = cache.getCacheStats();
      expect(stats.hits).toBe(2);
    });

    it("tracks misses correctly", async () => {
      await cache.get("miss-1");
      await cache.get("miss-2");

      const stats = cache.getCacheStats();
      expect(stats.misses).toBe(2);
    });

    it("computes hitRate correctly", async () => {
      const packet = createMockPacket();
      await cache.set("key", packet);

      await cache.get("key"); // hit
      await cache.get("missing"); // miss
      await cache.get("key"); // hit
      await cache.get("other-missing"); // miss

      const stats = cache.getCacheStats();
      expect(stats.hits).toBe(2);
      expect(stats.misses).toBe(2);
      expect(stats.hitRate).toBe(0.5);
    });

    it("returns 0 hitRate when no requests have been made", () => {
      const stats = cache.getCacheStats();
      expect(stats.hitRate).toBe(0);
    });

    it("resets stats", async () => {
      await cache.get("miss");
      expect(cache.getCacheStats().misses).toBe(1);

      cache.resetStats();
      expect(cache.getCacheStats().misses).toBe(0);
      expect(cache.getCacheStats().hits).toBe(0);
      expect(cache.getCacheStats().errors).toBe(0);
    });
  });
});

// ─── Invalidation Helpers ────────────────────────────────────────────────

describe("invalidation helpers", () => {
  let redis: RedisClient;
  let cache: ContextCache;

  beforeEach(() => {
    redis = createMockRedis();
    cache = new ContextCache(redis);
  });

  it("invalidateThreadCache calls invalidatePattern", async () => {
    const packet = createMockPacket();
    await cache.set("fennec:ctx:somehash", packet);

    await invalidateThreadCache(cache, "thread-123");

    expect(redis.keys).toHaveBeenCalled();
  });

  it("invalidateTaskCache calls invalidatePattern", async () => {
    const packet = createMockPacket();
    await cache.set("fennec:ctx:somehash", packet);

    await invalidateTaskCache(cache, "task-456");

    expect(redis.keys).toHaveBeenCalled();
  });

  it("invalidateWorkspaceCache calls invalidatePattern", async () => {
    const packet = createMockPacket();
    await cache.set("fennec:ctx:somehash", packet);

    await invalidateWorkspaceCache(cache, "ws-789");

    expect(redis.keys).toHaveBeenCalled();
  });
});
