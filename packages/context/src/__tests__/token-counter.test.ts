import { describe, it, expect } from "vitest";
import { estimateTokens, wouldExceedBudget } from "../token-counter.js";

describe("estimateTokens", () => {
  it("returns 0 for empty string", () => {
    expect(estimateTokens("")).toBe(0);
  });

  it("estimates ~4 chars per token", () => {
    // 100 chars should be ~25 tokens
    const text = "a".repeat(100);
    expect(estimateTokens(text)).toBe(25);
  });

  it("rounds up for non-divisible lengths", () => {
    // 5 chars -> ceil(5/4) = 2
    expect(estimateTokens("hello")).toBe(2);
  });

  it("estimates realistic text", () => {
    const text = "This is a realistic piece of English text for testing.";
    const tokens = estimateTokens(text);
    // ~54 chars / 4 = ~14 tokens
    expect(tokens).toBeGreaterThan(10);
    expect(tokens).toBeLessThan(20);
  });

  it("handles very long text", () => {
    const text = "a".repeat(200_000);
    expect(estimateTokens(text)).toBe(50_000);
  });

  it("handles single character", () => {
    expect(estimateTokens("a")).toBe(1);
  });
});

describe("wouldExceedBudget", () => {
  it("returns false when within budget", () => {
    expect(wouldExceedBudget(100, "hello", 200)).toBe(false);
  });

  it("returns true when over budget", () => {
    expect(wouldExceedBudget(100, "a".repeat(500), 200)).toBe(true);
  });

  it("returns false at exact budget", () => {
    // 100 current + "abcd" (1 token) = 101
    // maxTokens = 101 -> should not exceed
    expect(wouldExceedBudget(100, "abcd", 101)).toBe(false);
  });

  it("returns true when exactly one token over", () => {
    // 100 current + "abcd" (1 token) = 101 > 100
    expect(wouldExceedBudget(100, "abcd", 100)).toBe(true);
  });
});
