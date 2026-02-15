import { renderHook, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Mock the emitter singleton ─────────────────────────────

type EventHandler = (...args: unknown[]) => void;

let mockEmitter: {
  listeners: Map<string, Set<EventHandler>>;
  on: ReturnType<typeof vi.fn>;
};

vi.mock("@/api/mock/events", () => {
  return {
    getMockEventEmitter: vi.fn(() => mockEmitter),
  };
});

import { useRealtimeEvents } from "@/hooks/use-realtime-events";
import type { MockEvent } from "@/api/mock/events";

// ─── Tests ──────────────────────────────────────────────────

describe("useRealtimeEvents", () => {
  beforeEach(() => {
    const listeners = new Map<string, Set<EventHandler>>();
    mockEmitter = {
      listeners,
      on: vi.fn((eventType: string, handler: EventHandler) => {
        if (!listeners.has(eventType)) {
          listeners.set(eventType, new Set());
        }
        listeners.get(eventType)!.add(handler);
        return () => {
          listeners.get(eventType)?.delete(handler);
        };
      }),
    };
  });

  function emit(event: MockEvent) {
    // Notify type-specific listeners
    mockEmitter.listeners.get(event.type)?.forEach((cb) => cb(event));
    // Notify wildcard listeners
    mockEmitter.listeners.get("*")?.forEach((cb) => cb(event));
  }

  const sampleEvent: MockEvent = {
    type: "agent_output",
    taskId: "tsk_001",
    agentName: "test-agent",
    line: "Running tests...",
    timestamp: "2026-01-01T00:00:00Z",
  };

  const costEvent: MockEvent = {
    type: "cost_update",
    workspaceId: "ws_001",
    amount: 0.01,
    total: 1.5,
    timestamp: "2026-01-01T00:00:01Z",
  };

  it("subscribes to the specified event type on mount", () => {
    renderHook(() => useRealtimeEvents("agent_output"));
    expect(mockEmitter.on).toHaveBeenCalledWith(
      "agent_output",
      expect.any(Function),
    );
  });

  it("subscribes to wildcard when * is passed", () => {
    renderHook(() => useRealtimeEvents("*"));
    expect(mockEmitter.on).toHaveBeenCalledWith("*", expect.any(Function));
  });

  it("starts with empty events and null latestEvent", () => {
    const { result } = renderHook(() => useRealtimeEvents("agent_output"));
    expect(result.current.events).toEqual([]);
    expect(result.current.latestEvent).toBeNull();
  });

  it("accumulates events newest-first", () => {
    const { result } = renderHook(() => useRealtimeEvents("agent_output"));

    const event1: MockEvent = { ...sampleEvent, line: "first" };
    const event2: MockEvent = { ...sampleEvent, line: "second" };

    act(() => emit(event1));
    act(() => emit(event2));

    expect(result.current.events).toHaveLength(2);
    expect(result.current.events[0].type).toBe("agent_output");
    expect((result.current.events[0] as typeof sampleEvent).line).toBe(
      "second",
    );
    expect((result.current.events[1] as typeof sampleEvent).line).toBe("first");
  });

  it("tracks latestEvent", () => {
    const { result } = renderHook(() => useRealtimeEvents("agent_output"));

    act(() => emit(sampleEvent));
    expect(result.current.latestEvent).toEqual(sampleEvent);

    const next: MockEvent = { ...sampleEvent, line: "next" };
    act(() => emit(next));
    expect(result.current.latestEvent).toEqual(next);
  });

  it("caps events at maxHistory", () => {
    const { result } = renderHook(() =>
      useRealtimeEvents("agent_output", { maxHistory: 3 }),
    );

    act(() => {
      for (let i = 0; i < 5; i++) {
        emit({ ...sampleEvent, line: `line-${i}` });
      }
    });

    expect(result.current.events).toHaveLength(3);
    // Newest first
    expect((result.current.events[0] as typeof sampleEvent).line).toBe(
      "line-4",
    );
  });

  it("clear() resets events and latestEvent", () => {
    const { result } = renderHook(() => useRealtimeEvents("agent_output"));

    act(() => emit(sampleEvent));
    expect(result.current.events).toHaveLength(1);
    expect(result.current.latestEvent).not.toBeNull();

    act(() => result.current.clear());
    expect(result.current.events).toEqual([]);
    expect(result.current.latestEvent).toBeNull();
  });

  it("only receives events matching the subscribed type", () => {
    const { result } = renderHook(() => useRealtimeEvents("agent_output"));

    // Emit a cost_update — should not be received via the typed subscription
    act(() => emit(costEvent));
    expect(result.current.events).toHaveLength(0);

    act(() => emit(sampleEvent));
    expect(result.current.events).toHaveLength(1);
  });

  it("wildcard receives all event types", () => {
    const { result } = renderHook(() => useRealtimeEvents("*"));

    act(() => emit(sampleEvent));
    act(() => emit(costEvent));

    expect(result.current.events).toHaveLength(2);
  });

  it("unsubscribes on unmount", () => {
    const { unmount } = renderHook(() => useRealtimeEvents("agent_output"));

    expect(mockEmitter.listeners.get("agent_output")?.size).toBe(1);
    unmount();
    expect(mockEmitter.listeners.get("agent_output")?.size ?? 0).toBe(0);
  });

  it("re-subscribes when eventType changes", () => {
    const { rerender } = renderHook(
      ({ type }: { type: string }) =>
        useRealtimeEvents(type as "agent_output" | "cost_update"),
      { initialProps: { type: "agent_output" } },
    );

    expect(mockEmitter.on).toHaveBeenCalledWith(
      "agent_output",
      expect.any(Function),
    );

    rerender({ type: "cost_update" });

    expect(mockEmitter.on).toHaveBeenCalledWith(
      "cost_update",
      expect.any(Function),
    );
    // Old subscription cleaned up
    expect(mockEmitter.listeners.get("agent_output")?.size ?? 0).toBe(0);
  });
});
