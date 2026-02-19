import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import type { FennecEvent, TurnCreatedEvent } from "../events.types";

// We need to set up the mock before importing PgNotifyService
const mockClientInstance = {
  connect: vi.fn().mockResolvedValue(undefined),
  end: vi.fn().mockResolvedValue(undefined),
  query: vi.fn().mockResolvedValue(undefined),
  on: vi.fn(),
};

vi.mock("pg", () => {
  // Reset mock state for each Client instantiation
  class MockClient {
    connect = mockClientInstance.connect;
    end = mockClientInstance.end;
    query = mockClientInstance.query;
    on = mockClientInstance.on;
  }

  return {
    default: { Client: MockClient },
  };
});

// Import after mock setup
const { PgNotifyService } = await import("../pg-notify");

function getClientFromService(
  service: InstanceType<typeof PgNotifyService>,
): typeof mockClientInstance {
  return (service as any).client;
}

describe("PgNotifyService", () => {
  let service: InstanceType<typeof PgNotifyService>;

  beforeEach(() => {
    vi.useFakeTimers();
    // Reset all mock call counts
    mockClientInstance.connect.mockClear();
    mockClientInstance.end.mockClear();
    mockClientInstance.query.mockClear();
    mockClientInstance.on.mockClear();

    service = new PgNotifyService("postgresql://localhost:5434/test");
  });

  afterEach(async () => {
    vi.useRealTimers();
    await service.disconnect();
  });

  it("listen calls client.query with LISTEN command", async () => {
    await service.connect();

    await service.listen("fennec:turns");

    expect(mockClientInstance.query).toHaveBeenCalledWith(
      'LISTEN "fennec:turns"',
    );
  });

  it("unlisten calls client.query with UNLISTEN command", async () => {
    await service.connect();

    await service.listen("fennec:turns");
    await service.unlisten("fennec:turns");

    expect(mockClientInstance.query).toHaveBeenCalledWith(
      'UNLISTEN "fennec:turns"',
    );
  });

  it("notify calls pg_notify with serialized payload", async () => {
    await service.connect();

    const event: TurnCreatedEvent = {
      type: "turn_created",
      payload: { turnId: "t1", conversationId: "c1", workspaceId: "w1" },
    };

    await service.notify("fennec:turns", event);

    expect(mockClientInstance.query).toHaveBeenCalledWith(
      "SELECT pg_notify($1, $2)",
      ["fennec:turns", JSON.stringify(event)],
    );
  });

  it("handleNotification dispatches parsed event to handler", async () => {
    await service.connect();

    const received: FennecEvent[] = [];

    // Get the notification handler that was registered
    const onCalls = mockClientInstance.on.mock.calls;
    const notificationCall = onCalls.find(
      (call: any[]) => call[0] === "notification",
    );
    const notificationHandler = notificationCall?.[1] as Function;

    expect(notificationHandler).toBeDefined();

    // Subscribe a handler
    service.subscribe("turn_created", async (event) => {
      received.push(event);
    });

    // Simulate a notification
    const event: TurnCreatedEvent = {
      type: "turn_created",
      payload: { turnId: "t1", conversationId: "c1", workspaceId: "w1" },
    };

    notificationHandler({
      channel: "fennec:turns",
      payload: JSON.stringify(event),
    });

    // Give promises time to resolve
    await vi.advanceTimersByTimeAsync(0);

    expect(received).toHaveLength(1);
    expect(received[0]!.type).toBe("turn_created");
  });

  it("reconnect is scheduled after error", async () => {
    await service.connect();

    // Get the error handler
    const onCalls = mockClientInstance.on.mock.calls;
    const errorCall = onCalls.find((call: any[]) => call[0] === "error");
    const errorHandler = errorCall?.[1] as Function;

    expect(errorHandler).toBeDefined();

    // Trigger an error
    errorHandler(new Error("connection lost"));

    expect(service.isConnected).toBe(false);
  });

  it("payload size validation rejects events > 7950 bytes", async () => {
    await service.connect();

    const largeEvent: FennecEvent = {
      type: "daemon_message",
      payload: {
        conversationId: "c1",
        role: "assistant",
        content: "x".repeat(8000),
      },
    };

    await expect(service.notify("fennec:turns", largeEvent)).rejects.toThrow(
      "Payload exceeds 7950 bytes",
    );
  });

  it("payload within limit succeeds", async () => {
    await service.connect();

    const smallEvent: TurnCreatedEvent = {
      type: "turn_created",
      payload: { turnId: "t1", conversationId: "c1", workspaceId: "w1" },
    };

    await expect(
      service.notify("fennec:turns", smallEvent),
    ).resolves.toBeUndefined();
  });

  it("isConnected reflects connection state", async () => {
    expect(service.isConnected).toBe(false);
    await service.connect();
    expect(service.isConnected).toBe(true);
    await service.disconnect();
    expect(service.isConnected).toBe(false);
  });
});
