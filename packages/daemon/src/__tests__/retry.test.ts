import { describe, it, expect } from "vitest";
import { RetryBackoff, DEFAULT_RETRY_CONFIG } from "../retry.js";

describe("RetryBackoff", () => {
  it("should return null retryIn when no attempts made", () => {
    const backoff = new RetryBackoff();
    expect(backoff.retryIn()).toBeNull();
  });

  it("should return a delay after first increment", () => {
    const backoff = new RetryBackoff({
      ...DEFAULT_RETRY_CONFIG,
      jitterFactor: 0, // Disable jitter for deterministic test
    });
    backoff.increment();
    const delay = backoff.retryIn();
    expect(delay).not.toBeNull();
    expect(delay).toBe(1000); // baseDelayMs * 1.3^0 = 1000
  });

  it("should increase delay with each attempt", () => {
    const backoff = new RetryBackoff({
      ...DEFAULT_RETRY_CONFIG,
      jitterFactor: 0,
    });

    backoff.increment();
    const delay1 = backoff.retryIn()!;

    backoff.increment();
    const delay2 = backoff.retryIn()!;

    expect(delay2).toBeGreaterThan(delay1);
  });

  it("should return null when max attempts reached", () => {
    const backoff = new RetryBackoff({
      ...DEFAULT_RETRY_CONFIG,
      maxAttempts: 3,
    });

    backoff.increment();
    backoff.increment();
    backoff.increment();

    expect(backoff.retryIn()).toBeNull();
  });

  it("should reset state", () => {
    const backoff = new RetryBackoff();
    backoff.increment();
    backoff.increment();
    expect(backoff.retryAttempt).toBe(2);

    backoff.reset();
    expect(backoff.retryAttempt).toBe(0);
    expect(backoff.retryIn()).toBeNull();
  });

  it("should cap delay at maxDelayMs", () => {
    const backoff = new RetryBackoff({
      baseDelayMs: 1000,
      maxDelayMs: 2000,
      maxAttempts: 100,
      backoffMultiplier: 10,
      jitterFactor: 0,
    });

    backoff.increment();
    backoff.increment();
    backoff.increment();
    const delay = backoff.retryIn()!;
    expect(delay).toBeLessThanOrEqual(2000);
  });
});
