import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  createThreadConnection,
  createUserConnection,
  getWsBaseUrl,
} from "@/lib/websocket";

class MockWebSocket {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;

  readyState = MockWebSocket.CONNECTING;
  onopen: (() => void) | null = null;
  onclose: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  send = vi.fn();
  close = vi.fn();

  constructor(public url: string) {
    MockWebSocket.instances.push(this);
  }

  static instances: MockWebSocket[] = [];
  static reset() {
    MockWebSocket.instances = [];
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  MockWebSocket.reset();
  vi.stubGlobal("WebSocket", MockWebSocket);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("getWsBaseUrl", () => {
  it("replaces http with ws", () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://localhost:3001");
    expect(getWsBaseUrl()).toBe("ws://localhost:3001");
  });

  it("replaces https with wss", () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.example.com");
    expect(getWsBaseUrl()).toBe("wss://api.example.com");
  });
});

describe("createThreadConnection", () => {
  it("connects to the correct URL with token", () => {
    const conn = createThreadConnection("thread-1", "my-token");
    expect(MockWebSocket.instances).toHaveLength(1);
    expect(MockWebSocket.instances[0].url).toContain("/ws/thread/thread-1");
    expect(MockWebSocket.instances[0].url).toContain("token=my-token");
    expect(conn.status).toBe("connecting");
    conn.close();
  });

  it("transitions to connected on open", () => {
    const conn = createThreadConnection("t1", "tok");
    const ws = MockWebSocket.instances[0];
    ws.readyState = MockWebSocket.OPEN;
    ws.onopen?.();
    expect(conn.status).toBe("connected");
    conn.close();
  });
});

describe("createUserConnection", () => {
  it("connects to the correct URL", () => {
    const conn = createUserConnection("my-token");
    expect(MockWebSocket.instances[0].url).toContain("/ws/user?token=my-token");
    conn.close();
  });
});

describe("RealtimeConnection", () => {
  it("dispatches typed events to subscribers", () => {
    const conn = createThreadConnection("t1", "tok");
    const ws = MockWebSocket.instances[0];
    ws.readyState = MockWebSocket.OPEN;
    ws.onopen?.();

    const handler = vi.fn();
    const unsub = conn.subscribe("agent_output", handler);

    ws.onmessage?.({
      data: JSON.stringify({
        channel: "thread:t1",
        event: {
          type: "agent_output",
          content: "hello",
          messageType: "assistant",
          timestamp: "now",
        },
        timestamp: "now",
      }),
    });

    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith(
      expect.objectContaining({ type: "agent_output", content: "hello" }),
    );

    unsub();
    ws.onmessage?.({
      data: JSON.stringify({
        channel: "thread:t1",
        event: {
          type: "agent_output",
          content: "again",
          messageType: "assistant",
          timestamp: "now",
        },
        timestamp: "now",
      }),
    });
    expect(handler).toHaveBeenCalledTimes(1);
    conn.close();
  });

  it("responds to server pings", () => {
    const conn = createThreadConnection("t1", "tok");
    const ws = MockWebSocket.instances[0];
    ws.readyState = MockWebSocket.OPEN;
    ws.onopen?.();

    ws.onmessage?.({ data: JSON.stringify({ type: "ping" }) });
    expect(ws.send).toHaveBeenCalledWith(JSON.stringify({ type: "pong" }));
    conn.close();
  });

  it("stops reconnecting after 10 failures and sets error status", () => {
    const conn = createThreadConnection("t1", "tok");
    const statusCb = vi.fn();
    conn.onStatusChange(statusCb);

    // Simulate 10 consecutive close events
    for (let i = 0; i < 10; i++) {
      const ws = MockWebSocket.instances[MockWebSocket.instances.length - 1];
      ws.onclose?.();
      // Advance past max backoff to trigger reconnect
      vi.advanceTimersByTime(60_000);
    }

    // After 10 failures, the 11th close should set error
    const ws = MockWebSocket.instances[MockWebSocket.instances.length - 1];
    ws.onclose?.();
    vi.advanceTimersByTime(60_000);

    expect(conn.status).toBe("error");
    conn.close();
  });

  it("close() stops reconnection", () => {
    const conn = createThreadConnection("t1", "tok");
    const ws = MockWebSocket.instances[0];
    ws.onclose?.();
    expect(conn.status).toBe("reconnecting");

    conn.close();
    expect(conn.status).toBe("disconnected");

    vi.advanceTimersByTime(60_000);
    expect(conn.status).toBe("disconnected");
  });

  it("onStatusChange notifies subscribers", () => {
    const conn = createThreadConnection("t1", "tok");
    const cb = vi.fn();
    const unsub = conn.onStatusChange(cb);

    const ws = MockWebSocket.instances[0];
    ws.readyState = MockWebSocket.OPEN;
    ws.onopen?.();

    expect(cb).toHaveBeenCalledWith("connected");
    unsub();
    conn.close();
  });
});
