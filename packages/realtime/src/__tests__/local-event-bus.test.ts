import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { LocalEventBus } from "../local-event-bus";
import type {
  FennecEvent,
  TurnCreatedEvent,
  TaskQueuedEvent,
} from "../events.types";

describe("LocalEventBus", () => {
  let bus: LocalEventBus;

  beforeEach(() => {
    bus = new LocalEventBus();
  });

  afterEach(() => {
    bus.destroy();
  });

  it("publish + subscribe round-trip", async () => {
    const received: TurnCreatedEvent[] = [];

    bus.subscribe("turn_created", async (event) => {
      received.push(event);
    });

    const event: TurnCreatedEvent = {
      type: "turn_created",
      payload: { turnId: "t1", conversationId: "c1", workspaceId: "w1" },
    };

    await bus.publish(event);

    expect(received).toHaveLength(1);
    expect(received[0]!.payload.turnId).toBe("t1");
  });

  it("unsubscribe stops delivery", async () => {
    const received: FennecEvent[] = [];

    const unsub = bus.subscribe("turn_created", async (event) => {
      received.push(event);
    });

    await bus.publish({
      type: "turn_created",
      payload: { turnId: "t1", conversationId: "c1", workspaceId: "w1" },
    });

    expect(received).toHaveLength(1);

    unsub();

    await bus.publish({
      type: "turn_created",
      payload: { turnId: "t2", conversationId: "c2", workspaceId: "w2" },
    });

    // Should still be 1 — unsubscribed before second publish
    expect(received).toHaveLength(1);
  });

  it("subscribeAll receives all event types", async () => {
    const received: FennecEvent[] = [];

    bus.subscribeAll(async (event) => {
      received.push(event);
    });

    await bus.publish({
      type: "turn_created",
      payload: { turnId: "t1", conversationId: "c1", workspaceId: "w1" },
    });

    await bus.publish({
      type: "task_queued",
      payload: { taskId: "tk1", workspaceId: "w1", projectId: "p1" },
    });

    await bus.publish({
      type: "daemon_message",
      payload: { conversationId: "c1", role: "assistant", content: "hello" },
    });

    expect(received).toHaveLength(3);
    expect(received[0]!.type).toBe("turn_created");
    expect(received[1]!.type).toBe("task_queued");
    expect(received[2]!.type).toBe("daemon_message");
  });

  it("different event types do not cross-fire", async () => {
    const turnEvents: FennecEvent[] = [];
    const taskEvents: FennecEvent[] = [];

    bus.subscribe("turn_created", async (event) => {
      turnEvents.push(event);
    });

    bus.subscribe("task_queued", async (event) => {
      taskEvents.push(event);
    });

    await bus.publish({
      type: "turn_created",
      payload: { turnId: "t1", conversationId: "c1", workspaceId: "w1" },
    });

    expect(turnEvents).toHaveLength(1);
    expect(taskEvents).toHaveLength(0);
  });

  it("destroy removes all listeners", async () => {
    const received: FennecEvent[] = [];
    bus.subscribe("turn_created", async (event) => {
      received.push(event);
    });

    bus.destroy();

    await bus.publish({
      type: "turn_created",
      payload: { turnId: "t1", conversationId: "c1", workspaceId: "w1" },
    });

    expect(received).toHaveLength(0);
  });
});
