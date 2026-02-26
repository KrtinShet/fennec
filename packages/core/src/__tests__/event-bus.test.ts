import { describe, it, expect, vi } from "vitest";
import { EventBus, type EventName, type EventMap } from "../event-bus.js";

function taskCreatedPayload(): EventMap["task.created"] {
  return { taskId: "t1", projectId: "p1" };
}

describe("EventBus", () => {
  it("emits events to registered handlers", async () => {
    const bus = new EventBus();
    const handler = vi.fn();
    bus.on("task.created", handler);

    const payload = taskCreatedPayload();
    await bus.emit("task.created", payload);

    expect(handler).toHaveBeenCalledOnce();
    expect(handler).toHaveBeenCalledWith(payload);
  });

  it("supports multiple handlers for the same event", async () => {
    const bus = new EventBus();
    const a = vi.fn();
    const b = vi.fn();
    bus.on("task.created", a);
    bus.on("task.created", b);

    await bus.emit("task.created", taskCreatedPayload());

    expect(a).toHaveBeenCalledOnce();
    expect(b).toHaveBeenCalledOnce();
  });

  it("does not call handlers for other events", async () => {
    const bus = new EventBus();
    const handler = vi.fn();
    bus.on("task.assigned", handler);

    await bus.emit("task.created", taskCreatedPayload());

    expect(handler).not.toHaveBeenCalled();
  });

  it("removes handlers with off()", async () => {
    const bus = new EventBus();
    const handler = vi.fn();
    bus.on("task.created", handler);
    bus.off("task.created", handler);

    await bus.emit("task.created", taskCreatedPayload());

    expect(handler).not.toHaveBeenCalled();
  });

  it("once() fires handler exactly once", async () => {
    const bus = new EventBus();
    const handler = vi.fn();
    bus.once("task.created", handler);

    await bus.emit("task.created", taskCreatedPayload());
    await bus.emit("task.created", taskCreatedPayload());

    expect(handler).toHaveBeenCalledOnce();
  });

  it("wildcard listener receives all events", async () => {
    const bus = new EventBus();
    const spy = vi.fn();
    bus.on("*", spy);

    const p1 = taskCreatedPayload();
    const p2 = { taskId: "t1", agentSessionId: "s1" };

    await bus.emit("task.created", p1);
    await bus.emit("task.assigned", p2);

    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy).toHaveBeenCalledWith("task.created", p1);
    expect(spy).toHaveBeenCalledWith("task.assigned", p2);
  });

  it("removes wildcard listener with off('*', handler)", async () => {
    const bus = new EventBus();
    const spy = vi.fn();
    bus.on("*", spy);
    bus.off("*", spy);

    await bus.emit("task.created", taskCreatedPayload());

    expect(spy).not.toHaveBeenCalled();
  });

  it("isolates errors — one handler failing does not prevent others", async () => {
    const bus = new EventBus();
    const bad = vi.fn(() => {
      throw new Error("boom");
    });
    const good = vi.fn();
    bus.on("task.created", bad);
    bus.on("task.created", good);

    await bus.emit("task.created", taskCreatedPayload());

    expect(bad).toHaveBeenCalledOnce();
    expect(good).toHaveBeenCalledOnce();
  });

  it("isolates errors in wildcard handlers", async () => {
    const bus = new EventBus();
    const bad = vi.fn(() => {
      throw new Error("wildcard boom");
    });
    const good = vi.fn();
    bus.on("*", bad);
    bus.on("task.created", good);

    await bus.emit("task.created", taskCreatedPayload());

    expect(bad).toHaveBeenCalledOnce();
    expect(good).toHaveBeenCalledOnce();
  });

  it("supports async handlers", async () => {
    const bus = new EventBus();
    const order: number[] = [];
    bus.on("task.created", async () => {
      await new Promise((r) => setTimeout(r, 10));
      order.push(1);
    });
    bus.on("task.created", async () => {
      order.push(2);
    });

    await bus.emit("task.created", taskCreatedPayload());

    expect(order).toContain(1);
    expect(order).toContain(2);
  });

  it("emit resolves when there are no handlers", async () => {
    const bus = new EventBus();
    await expect(bus.emit("task.created", taskCreatedPayload())).resolves.toBeUndefined();
  });

  it("covers all expected event names", () => {
    const expectedEvents: EventName[] = [
      "task.created",
      "task.assigned",
      "task.status_changed",
      "agent.spawned",
      "agent.completed",
      "agent.stuck",
      "agent.message",
      "ci.failed",
      "ci.passed",
      "review.commented",
      "pr.created",
      "pr.merged",
      "knowledge.indexed",
      "notification.send",
    ];
    // Type-level check: if EventMap is missing a key this array would fail to compile.
    expect(expectedEvents).toHaveLength(14);
  });
});
