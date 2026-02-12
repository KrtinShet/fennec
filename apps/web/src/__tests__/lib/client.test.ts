import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { invalidateCache } from "@/lib/cache";
import { ApiError, NetworkError, apiClient } from "@/lib/client";

// Suppress PromiseRejectionHandledWarning from fake timers + rejected fetch
const noop = () => {};
let originalListeners: NodeJS.UnhandledRejectionListener[] = [];

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn());
  invalidateCache();
  originalListeners = process.rawListeners(
    "unhandledRejection",
  ) as NodeJS.UnhandledRejectionListener[];
  process.removeAllListeners("unhandledRejection");
  process.on("unhandledRejection", noop);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  process.removeListener("unhandledRejection", noop);
  for (const listener of originalListeners) {
    process.on("unhandledRejection", listener);
  }
});

function mockFetchResponse(status: number, body: unknown, ok?: boolean) {
  return {
    ok: ok ?? (status >= 200 && status < 300),
    status,
    statusText: `Status ${status}`,
    json: () => Promise.resolve(body),
  };
}

describe("ApiError", () => {
  it("isRetryable is true for status >= 500", () => {
    expect(new ApiError(500, "err", "").isRetryable).toBe(true);
    expect(new ApiError(503, "err", "").isRetryable).toBe(true);
  });

  it("isRetryable is true for status 0", () => {
    expect(new ApiError(0, "err", "").isRetryable).toBe(true);
  });

  it("isRetryable is false for 400", () => {
    expect(new ApiError(400, "err", "").isRetryable).toBe(false);
  });
});

describe("apiClient", () => {
  it("returns parsed JSON on success", async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValue(mockFetchResponse(200, { ok: true }));
    vi.stubGlobal("fetch", mockFetch);

    const result = await apiClient("/test");
    expect(result).toEqual({ ok: true });
  });

  it("retries on 500 then succeeds", async () => {
    // Mock Math.random to return 0 so backoff jitter is deterministic
    vi.spyOn(Math, "random").mockReturnValue(0);
    vi.useFakeTimers();

    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(
        mockFetchResponse(500, { error: "Server Error", detail: "fail" }),
      )
      .mockResolvedValueOnce(mockFetchResponse(200, { success: true }));
    vi.stubGlobal("fetch", mockFetch);

    const promise = apiClient("/retry-test", { method: "POST" });

    // backoffDelay(0) = 1000 * 2^0 + 0 = 1000ms
    await vi.advanceTimersByTimeAsync(1000);

    const result = await promise;
    expect(result).toEqual({ success: true });
    expect(mockFetch).toHaveBeenCalledTimes(2);

    vi.useRealTimers();
  });

  it("does not retry on 400", async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValue(
        mockFetchResponse(400, { error: "Bad Request", detail: "invalid" }),
      );
    vi.stubGlobal("fetch", mockFetch);

    await expect(apiClient("/bad", { method: "POST" })).rejects.toThrow(
      ApiError,
    );
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("wraps TypeError as NetworkError", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    vi.useFakeTimers();

    const mockFetch = vi.fn().mockImplementation(async () => {
      throw new TypeError("Failed to fetch");
    });
    vi.stubGlobal("fetch", mockFetch);

    const promise = apiClient("/net-err", { method: "POST" });

    // 3 retries: backoff(0)=1000, backoff(1)=2000, backoff(2)=4000
    await vi.advanceTimersByTimeAsync(1000);
    await vi.advanceTimersByTimeAsync(2000);
    await vi.advanceTimersByTimeAsync(4000);

    await expect(promise).rejects.toBeInstanceOf(NetworkError);

    vi.useRealTimers();
  });
});
