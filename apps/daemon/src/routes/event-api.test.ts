import { describe, it, expect, vi } from "vitest";
import { eventApiRoutes, type EventStoreRoutes, type EventRecord } from "./event-api.js";

const EVENT_1: EventRecord = {
  id: 1,
  type: "task.created",
  payload: { taskId: "t1" },
  timestamp: "2025-01-01T00:00:00Z",
};

function makeStore(overrides?: Partial<EventStoreRoutes>): EventStoreRoutes {
  return {
    listEvents: vi.fn().mockResolvedValue([EVENT_1]),
    createEvent: vi.fn().mockResolvedValue(EVENT_1),
    ...overrides,
  };
}

describe("eventApiRoutes", () => {
  describe("GET /api/events", () => {
    it("returns events list", async () => {
      const store = makeStore();
      const app = eventApiRoutes(store);
      const res = await app.request("/api/events");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(1);
      expect(body[0].type).toBe("task.created");
    });

    it("passes all filters", async () => {
      const store = makeStore();
      const app = eventApiRoutes(store);
      await app.request("/api/events?projectId=p1&type=ci.failed&limit=10");
      expect(store.listEvents).toHaveBeenCalledWith({
        projectId: "p1",
        type: "ci.failed",
        limit: 10,
      });
    });
  });

  describe("POST /api/events", () => {
    it("creates event and returns 201", async () => {
      const store = makeStore();
      const app = eventApiRoutes(store);
      const res = await app.request("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "task.updated", payload: { status: "done" } }),
      });
      expect(res.status).toBe(201);
      expect(store.createEvent).toHaveBeenCalledWith({
        type: "task.updated",
        payload: { status: "done" },
      });
    });

    it("returns 400 when type missing", async () => {
      const store = makeStore();
      const app = eventApiRoutes(store);
      const res = await app.request("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payload: { x: 1 } }),
      });
      expect(res.status).toBe(400);
    });

    it("defaults payload to empty object", async () => {
      const store = makeStore();
      const app = eventApiRoutes(store);
      await app.request("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "test.event" }),
      });
      expect(store.createEvent).toHaveBeenCalledWith({
        type: "test.event",
        payload: {},
      });
    });
  });
});
