import type { CompiledContext, ContextCache } from "./types.js";

interface CacheEntry {
  value: CompiledContext;
  expiresAt: number;
}

/**
 * In-memory context cache with TTL-based expiration.
 */
export function createContextCache(ttlMs: number): ContextCache {
  const store = new Map<string, CacheEntry>();

  function isExpired(entry: CacheEntry): boolean {
    return Date.now() > entry.expiresAt;
  }

  function evictExpired(): void {
    for (const [key, entry] of store) {
      if (isExpired(entry)) {
        store.delete(key);
      }
    }
  }

  return {
    get(key: string): CompiledContext | undefined {
      const entry = store.get(key);
      if (!entry) return undefined;
      if (isExpired(entry)) {
        store.delete(key);
        return undefined;
      }
      return entry.value;
    },

    set(key: string, value: CompiledContext): void {
      // Evict expired entries periodically to prevent unbounded growth
      if (store.size > 100) {
        evictExpired();
      }
      store.set(key, {
        value,
        expiresAt: Date.now() + ttlMs,
      });
    },

    invalidate(key: string): void {
      store.delete(key);
    },

    clear(): void {
      store.clear();
    },
  };
}

/**
 * Build a deterministic cache key for a task context.
 */
export function buildCacheKey(
  taskId: string,
  projectId: string,
  sourceNames: string[],
): string {
  const sortedSources = [...sourceNames].sort().join(",");
  return `ctx:${projectId}:${taskId}:${sortedSources}`;
}
