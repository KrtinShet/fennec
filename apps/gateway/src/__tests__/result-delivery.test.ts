import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import {
  deliverEvent,
  getBufferedCount,
  clearBuffer,
} from "../lib/result-delivery";
import type {
  ExecutionEventTextDelta,
  ExecutionEventError,
} from "@fennec/types";

// Mock global fetch
const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

function makeTextDelta(requestId = "req-001"): ExecutionEventTextDelta {
  return {
    type: "text_delta",
    requestId,
    content: "Hello",
    role: "assistant",
    parentToolUseId: null,
    timestamp: new Date().toISOString(),
  };
}

function makeErrorEvent(requestId = "req-001"): ExecutionEventError {
  return {
    type: "error",
    requestId,
    errorCode: "AGENT_SPAWN_FAILED",
    errorMessage: "Process failed to start",
    timestamp: new Date().toISOString(),
  };
}

describe("deliverEvent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearBuffer("req-001");
    clearBuffer("req-002");
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("delivers event successfully on first attempt", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
    });

    await deliverEvent(
      "http://localhost:8889/api/daemon-event",
      "test-token",
      makeTextDelta(),
    );

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockFetch).toHaveBeenCalledWith(
      "http://localhost:8889/api/daemon-event",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          "Content-Type": "application/json",
          "X-Daemon-Token": "test-token",
        }),
      }),
    );
  });

  it("retries on 500 errors", async () => {
    mockFetch
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        statusText: "Internal Server Error",
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 502,
        statusText: "Bad Gateway",
      })
      .mockResolvedValueOnce({ ok: true, status: 200 });

    await deliverEvent(
      "http://localhost:8889/api/daemon-event",
      "test-token",
      makeTextDelta(),
    );

    expect(mockFetch).toHaveBeenCalledTimes(3);
  });

  it("does not retry on 4xx client errors", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 400,
      statusText: "Bad Request",
    });

    await deliverEvent(
      "http://localhost:8889/api/daemon-event",
      "test-token",
      makeTextDelta(),
    );

    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("buffers events when all retries fail", async () => {
    mockFetch.mockRejectedValue(new Error("Network error"));

    await deliverEvent(
      "http://localhost:8889/api/daemon-event",
      "test-token",
      makeTextDelta(),
    );

    expect(mockFetch).toHaveBeenCalledTimes(3);
    expect(getBufferedCount("req-001")).toBe(1);
  });

  it("flushes buffer on successful delivery", async () => {
    // First: fill the buffer by failing
    mockFetch.mockRejectedValue(new Error("Network error"));
    await deliverEvent(
      "http://localhost:8889/api/daemon-event",
      "test-token",
      makeTextDelta(),
    );
    expect(getBufferedCount("req-001")).toBe(1);

    // Now succeed — should flush the buffer
    mockFetch.mockReset();
    mockFetch.mockResolvedValue({ ok: true, status: 200 });

    await deliverEvent(
      "http://localhost:8889/api/daemon-event",
      "test-token",
      makeTextDelta(),
    );

    // Buffer should be cleared after flush
    expect(getBufferedCount("req-001")).toBe(0);
  });

  it("retries on network timeout", async () => {
    const abortError = new Error("The operation was aborted");
    abortError.name = "AbortError";

    mockFetch
      .mockRejectedValueOnce(abortError)
      .mockRejectedValueOnce(abortError)
      .mockResolvedValueOnce({ ok: true, status: 200 });

    await deliverEvent(
      "http://localhost:8889/api/daemon-event",
      "test-token",
      makeTextDelta(),
    );

    expect(mockFetch).toHaveBeenCalledTimes(3);
  });

  it("delivers different event types", async () => {
    mockFetch.mockResolvedValue({ ok: true, status: 200 });

    await deliverEvent(
      "http://localhost:8889/api/daemon-event",
      "test-token",
      makeErrorEvent(),
    );

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const body = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(body.messages[0].type).toBe("error");
    expect(body.messages[0].errorCode).toBe("AGENT_SPAWN_FAILED");
  });
});
