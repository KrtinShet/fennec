import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { MessageDelivery } from "../delivery.js";
import type { MessageDeliveryEntry } from "../delivery.types.js";
import type { IDaemonRuntime } from "../runtime.js";
import type { ClaudeMessage } from "../shared.js";

function createMockRuntime(
  overrides?: Partial<IDaemonRuntime>,
): IDaemonRuntime {
  return {
    url: "http://localhost:3000",
    unixSocketPath: "/tmp/test.sock",
    normalizedUrl: "http://localhost:3000",
    logger: {
      info: vi.fn(),
      error: vi.fn(),
      warn: vi.fn(),
      debug: vi.fn(),
    } as unknown as IDaemonRuntime["logger"],
    teardown: vi.fn(),
    onTeardown: vi.fn(),
    serverPost: vi.fn().mockResolvedValue(undefined),
    listenToUnixSocket: vi.fn(),
    exitProcess: vi.fn(),
    killChildProcessGroup: vi.fn(),
    writeFileSync: vi.fn(),
    readFileSync: vi.fn(),
    appendFileSync: vi.fn(),
    spawnCommandLine: vi.fn(),
    ...overrides,
  } as IDaemonRuntime;
}

function createTestMessage(
  threadChatId: string = "tc-1",
  threadId: string = "t-1",
): { entry: MessageDeliveryEntry; message: ClaudeMessage } {
  const message: ClaudeMessage = {
    type: "assistant",
    message: { role: "assistant", content: [{ type: "text", text: "hello" }] },
    parent_tool_use_id: null,
    session_id: "sess-1",
  };
  return {
    message,
    entry: {
      threadId,
      threadChatId,
      messages: [message],
      token: "test-token",
    },
  };
}

describe("MessageDelivery", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("should debounce messages and flush after delay", async () => {
    const runtime = createMockRuntime();
    const delivery = new MessageDelivery(runtime, { flushDelayMs: 100 });

    const { entry } = createTestMessage();
    delivery.addMessage(entry);
    delivery.addMessage(entry);

    expect(runtime.serverPost).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(100);

    expect(runtime.serverPost).toHaveBeenCalledTimes(1);
  });

  it("should group messages by threadChatId", async () => {
    const runtime = createMockRuntime();
    const delivery = new MessageDelivery(runtime, { flushDelayMs: 50 });

    const { entry: entry1 } = createTestMessage("tc-1");
    const { entry: entry2 } = createTestMessage("tc-2");

    delivery.addMessage(entry1);
    delivery.addMessage(entry2);

    await vi.advanceTimersByTimeAsync(50);

    // Should send one POST per threadChatId group
    expect(runtime.serverPost).toHaveBeenCalledTimes(2);
  });

  it("should retry on failure", async () => {
    let callCount = 0;
    const runtime = createMockRuntime({
      serverPost: vi.fn().mockImplementation(async () => {
        callCount++;
        if (callCount === 1) {
          throw new Error("Network error");
        }
      }),
    });
    const delivery = new MessageDelivery(runtime, {
      flushDelayMs: 50,
      retryConfig: {
        baseDelayMs: 100,
        maxDelayMs: 1000,
        maxAttempts: 3,
        backoffMultiplier: 1.3,
        jitterFactor: 0,
      },
    });

    const { entry } = createTestMessage();
    delivery.addMessage(entry);

    // First flush - fails
    await vi.advanceTimersByTimeAsync(50);
    expect(runtime.serverPost).toHaveBeenCalledTimes(1);
    expect(delivery.bufferSize).toBe(1); // Message back in buffer

    // Retry flush after backoff
    await vi.advanceTimersByTimeAsync(200);
    expect(runtime.serverPost).toHaveBeenCalledTimes(2);
    expect(delivery.bufferSize).toBe(0); // Message delivered
  });

  it("should recover buffer on POST failure", async () => {
    const runtime = createMockRuntime({
      serverPost: vi.fn().mockRejectedValue(new Error("Server error")),
    });
    const delivery = new MessageDelivery(runtime, { flushDelayMs: 50 });

    const { entry } = createTestMessage();
    delivery.addMessage(entry);

    await vi.advanceTimersByTimeAsync(50);

    // Message should be put back in buffer on failure
    expect(delivery.bufferSize).toBe(1);
  });

  it("should cap buffer at maxBufferSize", () => {
    const runtime = createMockRuntime();
    const delivery = new MessageDelivery(runtime, {
      flushDelayMs: 1000,
      maxBufferSize: 3,
    });

    for (let i = 0; i < 5; i++) {
      const { entry } = createTestMessage(`tc-${i}`);
      delivery.addMessage(entry);
    }

    expect(delivery.bufferSize).toBeLessThanOrEqual(3);
  });

  it("should flush immediately on forceFlush", async () => {
    const runtime = createMockRuntime();
    const delivery = new MessageDelivery(runtime, { flushDelayMs: 10000 });

    const { entry } = createTestMessage();
    delivery.addMessage(entry);

    await delivery.forceFlush();

    expect(runtime.serverPost).toHaveBeenCalledTimes(1);
    expect(delivery.bufferSize).toBe(0);
  });
});
