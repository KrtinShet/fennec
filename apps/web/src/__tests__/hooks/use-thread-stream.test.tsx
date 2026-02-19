import { renderHook, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { queryKeys } from "@/api/query-keys";
import type { StreamingMessage } from "@/hooks/use-thread-stream";

// ─── Mocks ──────────────────────────────────────────────────

vi.mock("@/contexts/websocket-context", () => ({
  useWebSocket: vi.fn(),
}));

import { useWebSocket } from "@/contexts/websocket-context";

const mockUseWebSocket = vi.mocked(useWebSocket);

// ─── Mock Connection Factory ────────────────────────────────

type EventHandler = (...args: unknown[]) => void;

function createMockConnection() {
  const subscribers = new Map<string, EventHandler>();
  const statusCallbacks: EventHandler[] = [];

  return {
    conn: {
      status: "connecting" as string,
      subscribe: vi.fn((eventType: string, handler: EventHandler) => {
        subscribers.set(eventType, handler);
        return () => {
          subscribers.delete(eventType);
        };
      }),
      onStatusChange: vi.fn((cb: EventHandler) => {
        statusCallbacks.push(cb);
        return () => {
          const idx = statusCallbacks.indexOf(cb);
          if (idx >= 0) statusCallbacks.splice(idx, 1);
        };
      }),
      close: vi.fn(),
    },
    triggerEvent(type: string, event: Record<string, unknown>) {
      subscribers.get(type)?.(event);
    },
    triggerStatus(status: string) {
      statusCallbacks.forEach((cb) => cb(status));
    },
  };
}

// ─── Wrapper ────────────────────────────────────────────────

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
    },
  });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  Wrapper.displayName = "TestQueryWrapper";
  return { Wrapper, queryClient };
}

/** Helper to read streaming messages from the query cache. */
function getStreamingMessages(
  queryClient: QueryClient,
  threadId: string,
): StreamingMessage[] {
  return (
    queryClient.getQueryData<StreamingMessage[]>(
      queryKeys.messages.streaming(threadId),
    ) ?? []
  );
}

// ─── Tests ──────────────────────────────────────────────────

// Import after mocks are set up
import { useThreadStream } from "@/hooks/use-thread-stream";

describe("useThreadStream", () => {
  let mockConn: ReturnType<typeof createMockConnection>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let createThreadConnection: any;

  beforeEach(() => {
    vi.useFakeTimers();
    mockConn = createMockConnection();
    createThreadConnection = vi.fn().mockReturnValue(mockConn.conn);
    mockUseWebSocket.mockReturnValue({
      createThreadConnection,
      createUserConnection: vi.fn(),
      createSandboxConnection: vi.fn(),
      userConnectionStatus: "disconnected",
      subscribeUser: vi.fn().mockReturnValue(() => {}),
    });
  });

  it("returns disconnected and idle when no threadId", () => {
    const { Wrapper } = createWrapper();
    const { result } = renderHook(() => useThreadStream(undefined), {
      wrapper: Wrapper,
    });

    expect(result.current.connectionStatus).toBe("disconnected");
    expect(result.current.threadStatus).toBe("idle");
    expect(result.current.isStreaming).toBe(false);
    expect(createThreadConnection).not.toHaveBeenCalled();
  });

  it("returns disconnected and idle when enabled=false", () => {
    const { Wrapper } = createWrapper();
    const { result } = renderHook(() => useThreadStream("thread-1", false), {
      wrapper: Wrapper,
    });

    expect(result.current.connectionStatus).toBe("disconnected");
    expect(result.current.threadStatus).toBe("idle");
    expect(result.current.isStreaming).toBe(false);
    expect(createThreadConnection).not.toHaveBeenCalled();
  });

  it("connects on mount with threadId and enabled", () => {
    const { Wrapper } = createWrapper();
    renderHook(() => useThreadStream("thread-1"), {
      wrapper: Wrapper,
    });

    expect(createThreadConnection).toHaveBeenCalledWith("thread-1");
  });

  it("writes streaming messages to query cache on agent_output", () => {
    const { Wrapper, queryClient } = createWrapper();
    renderHook(() => useThreadStream("thread-1"), {
      wrapper: Wrapper,
    });

    act(() => {
      mockConn.triggerEvent("agent_output", {
        type: "agent_output",
        content: "Hello",
        messageType: "assistant",
        timestamp: "2026-01-01T00:00:00Z",
      });
    });

    const msgs = getStreamingMessages(queryClient, "thread-1");
    expect(msgs).toHaveLength(1);
    expect(msgs[0].content).toBe("Hello");
    expect(msgs[0].messageType).toBe("assistant");

    act(() => {
      mockConn.triggerEvent("agent_output", {
        type: "agent_output",
        content: "World",
        messageType: "tool_use",
        timestamp: "2026-01-01T00:00:01Z",
      });
    });

    const msgs2 = getStreamingMessages(queryClient, "thread-1");
    expect(msgs2).toHaveLength(2);
    expect(msgs2[1].content).toBe("World");
  });

  it("clears streaming messages from cache on turn_complete", () => {
    const { Wrapper, queryClient } = createWrapper();
    renderHook(() => useThreadStream("thread-1"), {
      wrapper: Wrapper,
    });

    act(() => {
      mockConn.triggerEvent("agent_output", {
        type: "agent_output",
        content: "msg1",
        messageType: "assistant",
        timestamp: "2026-01-01T00:00:00Z",
      });
      mockConn.triggerEvent("agent_output", {
        type: "agent_output",
        content: "msg2",
        messageType: "assistant",
        timestamp: "2026-01-01T00:00:01Z",
      });
    });

    expect(getStreamingMessages(queryClient, "thread-1")).toHaveLength(2);

    act(() => {
      mockConn.triggerEvent("turn_complete", {
        type: "turn_complete",
        timestamp: "2026-01-01T00:00:02Z",
      });
    });

    expect(getStreamingMessages(queryClient, "thread-1")).toEqual([]);
  });

  it("tracks threadStatus from status_change events", () => {
    const { Wrapper } = createWrapper();
    const { result } = renderHook(() => useThreadStream("thread-1"), {
      wrapper: Wrapper,
    });

    act(() => {
      mockConn.triggerEvent("status_change", {
        type: "status_change",
        toStatus: "booting",
      });
    });
    expect(result.current.threadStatus).toBe("booting");

    act(() => {
      mockConn.triggerEvent("status_change", {
        type: "status_change",
        toStatus: "provisioning",
      });
    });
    expect(result.current.threadStatus).toBe("booting");

    act(() => {
      mockConn.triggerEvent("status_change", {
        type: "status_change",
        toStatus: "working",
      });
    });
    expect(result.current.threadStatus).toBe("working");

    act(() => {
      mockConn.triggerEvent("status_change", {
        type: "status_change",
        toStatus: "running",
      });
    });
    expect(result.current.threadStatus).toBe("working");

    act(() => {
      mockConn.triggerEvent("status_change", {
        type: "status_change",
        toStatus: "thinking",
      });
    });
    expect(result.current.threadStatus).toBe("working");

    act(() => {
      mockConn.triggerEvent("status_change", {
        type: "status_change",
        toStatus: "awaiting_input",
      });
    });
    expect(result.current.threadStatus).toBe("awaiting_input");

    act(() => {
      mockConn.triggerEvent("status_change", {
        type: "status_change",
        toStatus: "idle",
      });
    });
    expect(result.current.threadStatus).toBe("awaiting_input");

    act(() => {
      mockConn.triggerEvent("status_change", {
        type: "status_change",
        toStatus: "error",
      });
    });
    expect(result.current.threadStatus).toBe("error");

    act(() => {
      mockConn.triggerEvent("status_change", {
        type: "status_change",
        toStatus: "failed",
      });
    });
    expect(result.current.threadStatus).toBe("error");
  });

  it("falls back to idle for unknown status_change values", () => {
    const { Wrapper } = createWrapper();
    const { result } = renderHook(() => useThreadStream("thread-1"), {
      wrapper: Wrapper,
    });

    act(() => {
      mockConn.triggerEvent("status_change", {
        type: "status_change",
        toStatus: "unknown_status",
      });
    });
    expect(result.current.threadStatus).toBe("idle");
  });

  it("isStreaming reflects streaming activity", () => {
    const { Wrapper } = createWrapper();
    const { result } = renderHook(() => useThreadStream("thread-1"), {
      wrapper: Wrapper,
    });

    expect(result.current.isStreaming).toBe(false);

    act(() => {
      mockConn.triggerEvent("agent_output", {
        type: "agent_output",
        content: "test",
        messageType: "assistant",
        timestamp: "2026-01-01T00:00:00Z",
      });
    });
    expect(result.current.isStreaming).toBe(true);

    act(() => {
      mockConn.triggerEvent("turn_complete", {
        type: "turn_complete",
        timestamp: "2026-01-01T00:00:01Z",
      });
    });
    expect(result.current.isStreaming).toBe(false);
  });

  it("hasError reflects connection error status", () => {
    const { Wrapper } = createWrapper();
    const { result } = renderHook(() => useThreadStream("thread-1"), {
      wrapper: Wrapper,
    });

    expect(result.current.hasError).toBe(false);

    act(() => {
      mockConn.triggerStatus("error");
    });
    expect(result.current.hasError).toBe(true);
    expect(result.current.connectionStatus).toBe("error");
  });

  it("invalidates messages query on turn_complete", () => {
    const { Wrapper, queryClient } = createWrapper();
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    renderHook(() => useThreadStream("thread-1"), {
      wrapper: Wrapper,
    });

    act(() => {
      mockConn.triggerEvent("turn_complete", {
        type: "turn_complete",
        timestamp: "2026-01-01T00:00:00Z",
      });
    });

    expect(invalidateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        queryKey: queryKeys.messages.list("thread-1"),
      }),
    );
  });

  it("invalidates thread query on status_change", () => {
    const { Wrapper, queryClient } = createWrapper();
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    renderHook(() => useThreadStream("thread-1"), {
      wrapper: Wrapper,
    });

    act(() => {
      mockConn.triggerEvent("status_change", {
        type: "status_change",
        toStatus: "working",
      });
    });

    expect(invalidateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        queryKey: queryKeys.threads.detail("thread-1"),
      }),
    );
  });

  it("does not invalidate messages on agent_output (only on turn_complete)", () => {
    const { Wrapper, queryClient } = createWrapper();
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    renderHook(() => useThreadStream("thread-1"), {
      wrapper: Wrapper,
    });

    act(() => {
      mockConn.triggerEvent("agent_output", {
        type: "agent_output",
        content: "hello",
        messageType: "assistant",
        timestamp: "2026-01-01T00:00:00Z",
      });
    });

    act(() => {
      vi.advanceTimersByTime(500);
    });

    // Should NOT invalidate messages during streaming
    expect(invalidateSpy).not.toHaveBeenCalledWith(
      expect.objectContaining({
        queryKey: queryKeys.messages.list("thread-1"),
      }),
    );
  });

  it("sets threadStatus to working on agent_output", () => {
    const { Wrapper } = createWrapper();
    const { result } = renderHook(() => useThreadStream("thread-1"), {
      wrapper: Wrapper,
    });

    expect(result.current.threadStatus).toBe("idle");

    act(() => {
      mockConn.triggerEvent("agent_output", {
        type: "agent_output",
        content: "working...",
        messageType: "assistant",
        timestamp: "2026-01-01T00:00:00Z",
      });
    });

    expect(result.current.threadStatus).toBe("working");
  });

  it("sets threadStatus to awaiting_input on turn_complete", () => {
    const { Wrapper } = createWrapper();
    const { result } = renderHook(() => useThreadStream("thread-1"), {
      wrapper: Wrapper,
    });

    act(() => {
      mockConn.triggerEvent("agent_output", {
        type: "agent_output",
        content: "hello",
        messageType: "assistant",
        timestamp: "2026-01-01T00:00:00Z",
      });
    });
    expect(result.current.threadStatus).toBe("working");

    act(() => {
      mockConn.triggerEvent("turn_complete", {
        type: "turn_complete",
        timestamp: "2026-01-01T00:00:01Z",
      });
    });

    expect(result.current.threadStatus).toBe("awaiting_input");
  });

  it("closes connection on unmount", () => {
    const { Wrapper } = createWrapper();
    const { unmount } = renderHook(() => useThreadStream("thread-1"), {
      wrapper: Wrapper,
    });

    unmount();

    expect(mockConn.conn.close).toHaveBeenCalled();
  });

  it("writes optional fields to query cache from agent_output events", () => {
    const { Wrapper, queryClient } = createWrapper();
    renderHook(() => useThreadStream("thread-1"), {
      wrapper: Wrapper,
    });

    act(() => {
      mockConn.triggerEvent("agent_output", {
        type: "agent_output",
        content: "tool result",
        messageType: "tool_result",
        sessionId: "session-123",
        parentToolUseId: "tool-456",
        timestamp: "2026-01-01T00:00:00Z",
      });
    });

    const msgs = getStreamingMessages(queryClient, "thread-1");
    expect(msgs[0].sessionId).toBe("session-123");
    expect(msgs[0].parentToolUseId).toBe("tool-456");
  });
});
