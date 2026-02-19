import { describe, it, expect } from "vitest";
import { tracer, withSpan } from "../lib/telemetry";

describe("telemetry", () => {
  it("tracer is defined", () => {
    expect(tracer).toBeDefined();
  });

  it("withSpan executes callback and returns result", async () => {
    const result = await withSpan("test-span", () => 42);
    expect(result).toBe(42);
  });

  it("withSpan handles async callbacks", async () => {
    const result = await withSpan("test-async-span", async () => {
      return "hello";
    });
    expect(result).toBe("hello");
  });

  it("withSpan propagates errors", async () => {
    await expect(
      withSpan("test-error-span", () => {
        throw new Error("test error");
      }),
    ).rejects.toThrow("test error");
  });
});
