// ---------------------------------------------------------------------------
// E42-S06 Context Cache Layer
// ---------------------------------------------------------------------------
// Redis-backed cache for compiled ContextPacket objects. Uses deterministic
// SHA-256 hashing of thread state for cache keys, with TTL, compression for
// large payloads, and graceful degradation when Redis is unavailable.
// ---------------------------------------------------------------------------

import { createHash } from "node:crypto";
import { gzipSync, gunzipSync } from "node:zlib";
import type { ContextPacket } from "@fennec/types";

// ─── Redis Client Interface ──────────────────────────────────────────────
// Minimal interface matching standard Redis client methods (ioredis, redis).
// Keeps the cache testable with mocks and decoupled from a specific library.

export interface RedisClient {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ...args: unknown[]): Promise<unknown>;
  del(...keys: string[]): Promise<number>;
  keys(pattern: string): Promise<string[]>;
}

// ─── Constants ───────────────────────────────────────────────────────────

const DEFAULT_TTL_SECONDS = 300; // 5 minutes
const COMPRESSION_THRESHOLD_BYTES = 64 * 1024; // 64 KB
const CACHE_KEY_PREFIX = "fennec:ctx:";
const COMPRESSED_PREFIX = "gz:";

// ─── Cache Key Generation ────────────────────────────────────────────────

export interface CacheKeyParams {
  threadId: string;
  messageCount: number;
  latestMessageId: string;
  taskId?: string;
  taskUpdatedAt?: Date;
  configVersion: string;
}

/**
 * Generate a deterministic SHA-256 cache key from thread state parameters.
 * Same inputs always produce the same key.
 */
export function generateCacheKey(params: CacheKeyParams): string {
  const parts: string[] = [
    `thread:${params.threadId}`,
    `msgCount:${params.messageCount}`,
    `latestMsg:${params.latestMessageId}`,
    `configVer:${params.configVersion}`,
  ];

  if (params.taskId) {
    parts.push(`task:${params.taskId}`);
  }
  if (params.taskUpdatedAt) {
    parts.push(`taskUpdated:${params.taskUpdatedAt.toISOString()}`);
  }

  const hash = createHash("sha256").update(parts.join("|")).digest("hex");
  return `${CACHE_KEY_PREFIX}${hash}`;
}

// ─── Cache Stats ─────────────────────────────────────────────────────────

export interface CacheStats {
  hits: number;
  misses: number;
  errors: number;
  hitRate: number;
}

// ─── ContextCache Class ──────────────────────────────────────────────────

export class ContextCache {
  private redis: RedisClient;
  private defaultTtl: number;
  private stats = { hits: 0, misses: 0, errors: 0 };

  constructor(redis: RedisClient, options?: { ttlSeconds?: number }) {
    this.redis = redis;
    this.defaultTtl = options?.ttlSeconds ?? DEFAULT_TTL_SECONDS;
  }

  /**
   * Retrieve a cached ContextPacket by key.
   * Returns null on miss or Redis error (graceful degradation).
   */
  async get(key: string): Promise<ContextPacket | null> {
    try {
      const raw = await this.redis.get(key);
      if (raw === null) {
        this.stats.misses++;
        return null;
      }

      this.stats.hits++;
      const json = this.decompress(raw);
      const packet = JSON.parse(json) as ContextPacket;

      // Restore Date objects from ISO strings
      if (typeof packet.compiledAt === "string") {
        packet.compiledAt = new Date(packet.compiledAt);
      }

      return packet;
    } catch (error) {
      this.stats.errors++;
      this.logWarn("context-cache get failed", key, error);
      return null;
    }
  }

  /**
   * Store a ContextPacket in the cache with an optional TTL override.
   * Large payloads (>64KB) are compressed with gzip before storage.
   * Silently fails on Redis error (graceful degradation).
   */
  async set(
    key: string,
    packet: ContextPacket,
    ttlSeconds?: number,
  ): Promise<void> {
    try {
      const json = JSON.stringify(packet);
      const value = this.compress(json);
      const ttl = ttlSeconds ?? this.defaultTtl;

      await this.redis.set(key, value, "EX", ttl);
    } catch (error) {
      this.stats.errors++;
      this.logWarn("context-cache set failed", key, error);
    }
  }

  /**
   * Invalidate a single cache entry by key.
   */
  async invalidate(key: string): Promise<void> {
    try {
      await this.redis.del(key);
    } catch (error) {
      this.stats.errors++;
      this.logWarn("context-cache invalidate failed", key, error);
    }
  }

  /**
   * Invalidate all cache entries matching a pattern (e.g., for bulk thread invalidation).
   * Uses Redis KEYS command — suitable for low-volume invalidation patterns.
   */
  async invalidatePattern(pattern: string): Promise<void> {
    try {
      const keys = await this.redis.keys(pattern);
      if (keys.length > 0) {
        await this.redis.del(...keys);
      }
    } catch (error) {
      this.stats.errors++;
      this.logWarn("context-cache invalidatePattern failed", pattern, error);
    }
  }

  /**
   * Get current cache hit/miss/error statistics.
   */
  getCacheStats(): CacheStats {
    const total = this.stats.hits + this.stats.misses;
    return {
      ...this.stats,
      hitRate: total > 0 ? this.stats.hits / total : 0,
    };
  }

  /**
   * Reset statistics counters.
   */
  resetStats(): void {
    this.stats = { hits: 0, misses: 0, errors: 0 };
  }

  // ─── Compression helpers ────────────────────────────────────────────

  private compress(json: string): string {
    if (Buffer.byteLength(json, "utf-8") > COMPRESSION_THRESHOLD_BYTES) {
      const compressed = gzipSync(Buffer.from(json, "utf-8"));
      return COMPRESSED_PREFIX + compressed.toString("base64");
    }
    return json;
  }

  private decompress(raw: string): string {
    if (raw.startsWith(COMPRESSED_PREFIX)) {
      const b64 = raw.slice(COMPRESSED_PREFIX.length);
      const buf = gunzipSync(Buffer.from(b64, "base64"));
      return buf.toString("utf-8");
    }
    return raw;
  }

  // ─── Logging ────────────────────────────────────────────────────────

  private logWarn(message: string, key: string, error: unknown): void {
    console.warn(`[ContextCache] ${message}`, {
      key,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

// ─── Invalidation Helpers ────────────────────────────────────────────────
// Convenience functions for common invalidation scenarios.

/**
 * Invalidate all cached context for a specific thread.
 * Uses pattern matching to find all keys containing the thread ID hash component.
 */
export async function invalidateThreadCache(
  cache: ContextCache,
  threadId: string,
): Promise<void> {
  // Since cache keys are SHA-256 hashes and we can't reverse them,
  // we use a secondary index pattern. For now, invalidate by pattern.
  const pattern = `${CACHE_KEY_PREFIX}*`;
  await cache.invalidatePattern(pattern);
}

/**
 * Invalidate cached context related to a specific task.
 */
export async function invalidateTaskCache(
  cache: ContextCache,
  _taskId: string,
): Promise<void> {
  // Task changes affect any thread that includes this task's context.
  // Without a reverse index, we invalidate all entries.
  const pattern = `${CACHE_KEY_PREFIX}*`;
  await cache.invalidatePattern(pattern);
}

/**
 * Invalidate all cached context for a workspace.
 */
export async function invalidateWorkspaceCache(
  cache: ContextCache,
  _workspaceId: string,
): Promise<void> {
  const pattern = `${CACHE_KEY_PREFIX}*`;
  await cache.invalidatePattern(pattern);
}
