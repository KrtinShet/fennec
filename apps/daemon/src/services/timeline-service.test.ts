import { describe, it, expect, vi, beforeEach } from "vitest";
import { TimelineService, type TimelineStore } from "./timeline-service.js";

function makeStore(overrides?: Partial<TimelineStore>): TimelineStore {
  return {
    insert: vi.fn().mockResolvedValue(undefined),
    getBySession: vi.fn().mockResolvedValue([]),
    getByProject: vi.fn().mockResolvedValue([]),
    getStats: vi.fn().mockResolvedValue({ totalTools: 0, avgDuration: 0, errorRate: 0 }),
    ...overrides,
  };
}

describe("TimelineService", () => {
  let service: TimelineService;

  beforeEach(() => {
    service = new TimelineService();
  });

  describe("recordEvent", () => {
    it("creates an event with id and timestamp", async () => {
      const event = await service.recordEvent({
        sessionId: "s1",
        taskId: "t1",
        projectId: "p1",
        kind: "session_start",
      });

      expect(event.id).toBeDefined();
      expect(event.timestamp).toBeInstanceOf(Date);
      expect(event.kind).toBe("session_start");
    });

    it("persists to store when provided", async () => {
      const store = makeStore();
      const svc = new TimelineService(store);

      await svc.recordEvent({
        sessionId: "s1",
        taskId: "t1",
        projectId: "p1",
        kind: "tool_start",
        toolName: "Read",
      });

      expect(store.insert).toHaveBeenCalledTimes(1);
    });

    it("emits timeline:event on record", async () => {
      const handler = vi.fn();
      service.on("timeline:event", handler);

      await service.recordEvent({
        sessionId: "s1",
        taskId: "t1",
        projectId: "p1",
        kind: "session_start",
      });

      expect(handler).toHaveBeenCalledTimes(1);
      expect(handler.mock.calls[0]![0].kind).toBe("session_start");
    });

    it("trims buffer when exceeding max size", async () => {
      // Record many events to trigger trimming
      for (let i = 0; i < 10_001; i++) {
        await service.recordEvent({
          sessionId: "s1",
          taskId: "t1",
          projectId: "p1",
          kind: "thinking",
        });
      }

      // After trimming, should be around 5000 events
      const timeline = service.getTimeline("s1", { limit: 100_000 });
      expect(timeline.length).toBeLessThanOrEqual(5_001);
    });
  });

  describe("startTool / endTool", () => {
    it("tracks tool duration correctly", async () => {
      await service.startTool("s1", "t1", "p1", "Read", "tool-1", "/src/index.ts");

      // Small delay to get measurable duration
      await new Promise((r) => setTimeout(r, 10));

      await service.endTool("tool-1", "success");

      const timeline = service.getTimeline("s1");
      const toolEnd = timeline.find((e) => e.kind === "tool_end");
      expect(toolEnd).toBeDefined();
      expect(toolEnd!.status).toBe("success");
      expect(toolEnd!.durationMs).toBeGreaterThanOrEqual(0);
      expect(toolEnd!.toolName).toBe("Read");
    });

    it("endTool is a no-op for unknown toolUseId", async () => {
      await service.endTool("nonexistent", "success");
      const timeline = service.getTimeline("s1");
      expect(timeline).toHaveLength(0);
    });

    it("truncates tool input to 200 chars", async () => {
      const longInput = "x".repeat(500);
      await service.startTool("s1", "t1", "p1", "Bash", "tool-1", longInput);

      const timeline = service.getTimeline("s1");
      expect(timeline[0]!.toolInput!.length).toBe(200);
    });
  });

  describe("getTimeline", () => {
    it("filters by sessionId", async () => {
      await service.recordEvent({ sessionId: "s1", taskId: "t1", projectId: "p1", kind: "session_start" });
      await service.recordEvent({ sessionId: "s2", taskId: "t2", projectId: "p1", kind: "session_start" });

      const timeline = service.getTimeline("s1");
      expect(timeline).toHaveLength(1);
      expect(timeline[0]!.sessionId).toBe("s1");
    });

    it("supports limit and offset", async () => {
      for (let i = 0; i < 5; i++) {
        await service.recordEvent({
          sessionId: "s1",
          taskId: "t1",
          projectId: "p1",
          kind: "thinking",
          metadata: { index: i },
        });
      }

      const result = service.getTimeline("s1", { limit: 2, offset: 2 });
      expect(result).toHaveLength(2);
      expect((result[0]!.metadata as { index: number }).index).toBe(2);
    });
  });

  describe("getProjectTimeline", () => {
    it("filters by projectId", async () => {
      await service.recordEvent({ sessionId: "s1", taskId: "t1", projectId: "p1", kind: "session_start" });
      await service.recordEvent({ sessionId: "s2", taskId: "t2", projectId: "p2", kind: "session_start" });

      const timeline = service.getProjectTimeline("p1");
      expect(timeline).toHaveLength(1);
      expect(timeline[0]!.projectId).toBe("p1");
    });

    it("filters by since date", async () => {
      const now = new Date();
      const past = new Date(now.getTime() - 60_000);

      // This event will have a timestamp >= now (recorded after 'since')
      await service.recordEvent({ sessionId: "s1", taskId: "t1", projectId: "p1", kind: "session_start" });

      const timeline = service.getProjectTimeline("p1", { since: past });
      expect(timeline).toHaveLength(1);

      const future = new Date(now.getTime() + 60_000);
      const futureTimeline = service.getProjectTimeline("p1", { since: future });
      expect(futureTimeline).toHaveLength(0);
    });
  });

  describe("getStats", () => {
    it("returns zeros for empty session", () => {
      const stats = service.getStats("s1");
      expect(stats.totalTools).toBe(0);
      expect(stats.avgDuration).toBe(0);
      expect(stats.errorRate).toBe(0);
    });

    it("computes correct stats", async () => {
      await service.recordEvent({
        sessionId: "s1",
        taskId: "t1",
        projectId: "p1",
        kind: "tool_end",
        status: "success",
        durationMs: 100,
      });
      await service.recordEvent({
        sessionId: "s1",
        taskId: "t1",
        projectId: "p1",
        kind: "tool_end",
        status: "success",
        durationMs: 300,
      });
      await service.recordEvent({
        sessionId: "s1",
        taskId: "t1",
        projectId: "p1",
        kind: "tool_end",
        status: "failure",
        durationMs: 200,
      });

      const stats = service.getStats("s1");
      expect(stats.totalTools).toBe(3);
      expect(stats.avgDuration).toBe(200);
      expect(stats.errorRate).toBeCloseTo(1 / 3);
    });

    it("does not count tool_start events", async () => {
      await service.recordEvent({
        sessionId: "s1",
        taskId: "t1",
        projectId: "p1",
        kind: "tool_start",
        status: "pending",
      });

      const stats = service.getStats("s1");
      expect(stats.totalTools).toBe(0);
    });
  });
});
