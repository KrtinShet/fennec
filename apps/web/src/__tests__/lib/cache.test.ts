import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  getCached,
  setCached,
  invalidateCache,
  cachedFetch,
} from "@/lib/cache";

beforeEach(() => {
  invalidateCache();
  vi.useRealTimers();
});

describe("getCached", () => {
  it("returns undefined for a missing key", () => {
    expect(getCached("nope")).toBeUndefined();
  });

  it("returns the value within TTL", () => {
    setCached("k", 42, 5000);
    expect(getCached("k")).toBe(42);
  });

  it("returns undefined after TTL expires", () => {
    vi.useFakeTimers();
    setCached("k", "val", 1000);
    vi.advanceTimersByTime(1001);
    expect(getCached("k")).toBeUndefined();
  });
});

describe("invalidateCache", () => {
  it("clears all entries when called without prefix", () => {
    setCached("a", 1);
    setCached("b", 2);
    invalidateCache();
    expect(getCached("a")).toBeUndefined();
    expect(getCached("b")).toBeUndefined();
  });

  it("clears only entries matching the prefix", () => {
    setCached("users:1", "alice");
    setCached("users:2", "bob");
    setCached("posts:1", "hello");
    invalidateCache("users:");
    expect(getCached("users:1")).toBeUndefined();
    expect(getCached("users:2")).toBeUndefined();
    expect(getCached("posts:1")).toBe("hello");
  });
});

describe("cachedFetch", () => {
  it("calls fetcher on cache miss and returns cached on hit", async () => {
    const fetcher = vi.fn().mockResolvedValue("data");
    const first = await cachedFetch("key", fetcher);
    const second = await cachedFetch("key", fetcher);
    expect(first).toBe("data");
    expect(second).toBe("data");
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("deduplicates concurrent calls", async () => {
    const fetcher = vi.fn().mockResolvedValue("result");
    const [a, b] = await Promise.all([
      cachedFetch("dup", fetcher),
      cachedFetch("dup", fetcher),
    ]);
    expect(a).toBe("result");
    expect(b).toBe("result");
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("cleans up inflight entry on error", async () => {
    const fetcher = vi.fn().mockRejectedValue(new Error("fail"));
    await expect(cachedFetch("err", fetcher)).rejects.toThrow("fail");

    // A new call should invoke the fetcher again (inflight was cleaned up)
    fetcher.mockResolvedValue("ok");
    const result = await cachedFetch("err", fetcher);
    expect(result).toBe("ok");
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
