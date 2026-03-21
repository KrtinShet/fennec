import { describe, it, expect, vi, beforeEach } from "vitest";
import { AttentionService, type AttentionStore } from "./attention-service.js";

function makeStore(overrides?: Partial<AttentionStore>): AttentionStore {
  return {
    upsert: vi.fn().mockResolvedValue(undefined),
    getAll: vi.fn().mockResolvedValue([]),
    getBySession: vi.fn().mockResolvedValue(null),
    delete: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe("AttentionService", () => {
  let service: AttentionService;

  beforeEach(() => {
    service = new AttentionService();
  });

  describe("updateState", () => {
    it("creates a new entry when none exists", async () => {
      await service.updateState("s1", {
        state: "working",
        taskId: "t1",
        projectId: "p1",
        title: "Test task",
      });

      const all = service.getAll();
      expect(all).toHaveLength(1);
      expect(all[0]!.sessionId).toBe("s1");
      expect(all[0]!.state).toBe("working");
      expect(all[0]!.title).toBe("Test task");
    });

    it("updates an existing entry", async () => {
      await service.updateState("s1", {
        state: "working",
        taskId: "t1",
        projectId: "p1",
        title: "Test task",
      });

      await service.updateState("s1", {
        state: "needs_input",
        reason: "Needs approval",
      });

      const entry = service.getBySession("s1");
      expect(entry).toBeDefined();
      expect(entry!.state).toBe("needs_input");
      expect(entry!.reason).toBe("Needs approval");
      // Preserves original fields
      expect(entry!.taskId).toBe("t1");
    });

    it("persists to store when provided", async () => {
      const store = makeStore();
      const svc = new AttentionService(store);

      await svc.updateState("s1", {
        state: "working",
        taskId: "t1",
        projectId: "p1",
        title: "Persisted",
      });

      expect(store.upsert).toHaveBeenCalledTimes(1);
      const arg = (store.upsert as ReturnType<typeof vi.fn>).mock.calls[0]![0] as { sessionId: string };
      expect(arg.sessionId).toBe("s1");
    });

    it("emits attention:changed on every update", async () => {
      const handler = vi.fn();
      service.on("attention:changed", handler);

      await service.updateState("s1", {
        state: "working",
        taskId: "t1",
        projectId: "p1",
        title: "Test",
      });

      expect(handler).toHaveBeenCalledTimes(1);
      expect(handler.mock.calls[0]![0].state).toBe("working");
    });

    it("emits attention:needs_input when state is needs_input", async () => {
      const handler = vi.fn();
      service.on("attention:needs_input", handler);

      await service.updateState("s1", {
        state: "needs_input",
        taskId: "t1",
        projectId: "p1",
        title: "Blocked",
      });

      expect(handler).toHaveBeenCalledTimes(1);
    });

    it("does not emit attention:needs_input for other states", async () => {
      const handler = vi.fn();
      service.on("attention:needs_input", handler);

      await service.updateState("s1", {
        state: "working",
        taskId: "t1",
        projectId: "p1",
        title: "Working",
      });

      expect(handler).not.toHaveBeenCalled();
    });
  });

  describe("getAll", () => {
    it("returns entries sorted by priority", async () => {
      await service.updateState("s1", { state: "idle", taskId: "t1", projectId: "p1", title: "Idle" });
      await service.updateState("s2", { state: "needs_input", taskId: "t2", projectId: "p1", title: "Input" });
      await service.updateState("s3", { state: "working", taskId: "t3", projectId: "p1", title: "Working" });
      await service.updateState("s4", { state: "failed", taskId: "t4", projectId: "p1", title: "Failed" });
      await service.updateState("s5", { state: "stuck", taskId: "t5", projectId: "p1", title: "Stuck" });
      await service.updateState("s6", { state: "completed", taskId: "t6", projectId: "p1", title: "Done" });

      const all = service.getAll();
      expect(all.map((e) => e.state)).toEqual([
        "needs_input",
        "failed",
        "stuck",
        "working",
        "completed",
        "idle",
      ]);
    });
  });

  describe("getByState", () => {
    it("filters by state", async () => {
      await service.updateState("s1", { state: "working", taskId: "t1", projectId: "p1", title: "A" });
      await service.updateState("s2", { state: "working", taskId: "t2", projectId: "p1", title: "B" });
      await service.updateState("s3", { state: "failed", taskId: "t3", projectId: "p1", title: "C" });

      const working = service.getByState("working");
      expect(working).toHaveLength(2);
      expect(working.every((e) => e.state === "working")).toBe(true);
    });
  });

  describe("getNeedsAttention", () => {
    it("returns only needs_input, failed, and stuck entries", async () => {
      await service.updateState("s1", { state: "working", taskId: "t1", projectId: "p1", title: "A" });
      await service.updateState("s2", { state: "needs_input", taskId: "t2", projectId: "p1", title: "B" });
      await service.updateState("s3", { state: "failed", taskId: "t3", projectId: "p1", title: "C" });
      await service.updateState("s4", { state: "stuck", taskId: "t4", projectId: "p1", title: "D" });
      await service.updateState("s5", { state: "completed", taskId: "t5", projectId: "p1", title: "E" });

      const needs = service.getNeedsAttention();
      expect(needs).toHaveLength(3);
      const states = needs.map((e) => e.state);
      expect(states).toContain("needs_input");
      expect(states).toContain("failed");
      expect(states).toContain("stuck");
    });
  });

  describe("dismiss", () => {
    it("changes needs_input to working", async () => {
      await service.updateState("s1", {
        state: "needs_input",
        taskId: "t1",
        projectId: "p1",
        title: "Blocked",
      });

      service.dismiss("s1");

      // Allow microtask to complete the updateState call
      await new Promise((r) => setTimeout(r, 10));

      const entry = service.getBySession("s1");
      expect(entry!.state).toBe("working");
    });

    it("does not change state for non-needs_input entries", async () => {
      await service.updateState("s1", {
        state: "failed",
        taskId: "t1",
        projectId: "p1",
        title: "Failed",
      });

      service.dismiss("s1");

      const entry = service.getBySession("s1");
      expect(entry!.state).toBe("failed");
    });
  });

  describe("cleanup", () => {
    it("removes entry from memory", async () => {
      await service.updateState("s1", {
        state: "working",
        taskId: "t1",
        projectId: "p1",
        title: "Test",
      });

      service.cleanup("s1");

      expect(service.getBySession("s1")).toBeUndefined();
      expect(service.getAll()).toHaveLength(0);
    });
  });
});
