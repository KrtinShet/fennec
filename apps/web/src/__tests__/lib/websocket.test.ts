import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { WebSocketClient } from "@/lib/websocket";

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

  constructor(public url: string) {}
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("WebSocket", MockWebSocket);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function getLastMockWs(): MockWebSocket {
  // The client creates `new WebSocket(url)` — we grab the instance via the constructor spy
  const calls = (
    MockWebSocket as unknown as { mock?: { instances: MockWebSocket[] } }
  ).mock?.instances;
  if (calls && calls.length) return calls[calls.length - 1];
  // Fallback: access via private field
  return undefined as unknown as MockWebSocket;
}

describe("WebSocketClient", () => {
  it("connect() sets status to connecting, then connected on open", () => {
    const onStatus = vi.fn();
    const client = new WebSocketClient({
      url: "ws://test",
      onStatusChange: onStatus,
    });

    client.connect();
    expect(client.status).toBe("connecting");

    // Grab the underlying mock WS and simulate open
    const ws = (client as unknown as { ws: MockWebSocket }).ws!;
    ws.readyState = MockWebSocket.OPEN;
    ws.onopen?.();

    expect(client.status).toBe("connected");
    expect(onStatus).toHaveBeenCalledWith("connecting");
    expect(onStatus).toHaveBeenCalledWith("connected");
  });

  it("send() queues messages when disconnected, sends when OPEN", () => {
    const client = new WebSocketClient({ url: "ws://test" });
    // Send before connect — should queue
    client.send({ hello: "world" });

    client.connect();
    const ws = (client as unknown as { ws: MockWebSocket }).ws!;
    expect(ws.send).not.toHaveBeenCalled();

    // Simulate open — should flush
    ws.readyState = MockWebSocket.OPEN;
    ws.onopen?.();
    expect(ws.send).toHaveBeenCalledWith(JSON.stringify({ hello: "world" }));
  });

  it("flushes queued messages on reconnect", () => {
    const client = new WebSocketClient({ url: "ws://test" });
    client.send("queued-msg");

    client.connect();
    const ws = (client as unknown as { ws: MockWebSocket }).ws!;
    ws.readyState = MockWebSocket.OPEN;
    ws.onopen?.();

    expect(ws.send).toHaveBeenCalledWith("queued-msg");
  });

  it("destroy() stops reconnection and sets disconnected", () => {
    const onStatus = vi.fn();
    const client = new WebSocketClient({
      url: "ws://test",
      onStatusChange: onStatus,
    });

    client.connect();
    const ws = (client as unknown as { ws: MockWebSocket }).ws!;

    // Simulate close to trigger reconnect scheduling
    ws.onclose?.();
    expect(client.status).toBe("reconnecting");

    client.destroy();
    expect(client.status).toBe("disconnected");

    // Advancing timers should NOT trigger a new connect
    vi.advanceTimersByTime(60_000);
    expect(client.status).toBe("disconnected");
  });

  it("scheduleReconnect uses exponential backoff capped at maxDelay", () => {
    const client = new WebSocketClient({
      url: "ws://test",
      baseReconnectDelay: 100,
      maxReconnectDelay: 500,
    });

    // We'll track connect calls by counting WebSocket constructor calls
    const constructorSpy = vi.fn(MockWebSocket);
    vi.stubGlobal("WebSocket", constructorSpy);

    client.connect(); // attempt 0
    expect(constructorSpy).toHaveBeenCalledTimes(1);

    // Simulate close → schedules reconnect at 100ms (100 * 2^0)
    const ws1 = (client as unknown as { ws: MockWebSocket }).ws!;
    ws1.onclose?.();

    vi.advanceTimersByTime(99);
    expect(constructorSpy).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1); // 100ms total
    expect(constructorSpy).toHaveBeenCalledTimes(2);

    // Simulate close again → 200ms (100 * 2^1)
    const ws2 = (client as unknown as { ws: MockWebSocket }).ws!;
    ws2.onclose?.();

    vi.advanceTimersByTime(199);
    expect(constructorSpy).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(1); // 200ms
    expect(constructorSpy).toHaveBeenCalledTimes(3);

    // Simulate close again → 400ms (100 * 2^2)
    const ws3 = (client as unknown as { ws: MockWebSocket }).ws!;
    ws3.onclose?.();
    vi.advanceTimersByTime(400);
    expect(constructorSpy).toHaveBeenCalledTimes(4);

    // Simulate close again → capped at 500ms (100 * 2^3 = 800, capped to 500)
    const ws4 = (client as unknown as { ws: MockWebSocket }).ws!;
    ws4.onclose?.();
    vi.advanceTimersByTime(499);
    expect(constructorSpy).toHaveBeenCalledTimes(4);
    vi.advanceTimersByTime(1); // 500ms
    expect(constructorSpy).toHaveBeenCalledTimes(5);
  });
});
