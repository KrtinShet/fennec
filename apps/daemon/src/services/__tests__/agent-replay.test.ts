import { describe, it, expect, vi, beforeEach } from "vitest";
import { AgentReplay, type EventBusLike } from "../agent-replay.js";
import type { CostData, ReplayRecord, ReplayStore, ToolCallRecord } from "../../stores/replay-store.js";

// ── Mock helpers ─────────────────────────────────────────

function makeReplayStore(): ReplayStore {
  const records = new Map<string, ReplayRecord>();
  let counter = 0;

  return {
    create: vi.fn(async (data) => {
      const record: ReplayRecord = {
        id: `replay-${++counter}`,
        sessionId: data.sessionId,
        taskId: data.taskId ?? null,
        projectId: data.projectId ?? null,
        agentType: data.agentType,
        outcome: null,
        toolCalls: [],
        costs: [],
        totalCost: 0,
        contextSnapshot: data.contextSnapshot,
        learnings: [],
        startedAt: new Date().toISOString(),
        finishedAt: null,
      };
      records.set(data.sessionId, record);
      return record;
    }),
    get: vi.fn(async (sessionId: string) => records.get(sessionId) ?? null),
    update: vi.fn(async (sessionId: string, data) => {
      const existing = records.get(sessionId);
      if (!existing) return null;
      const updated = { ...existing, ...data };
      records.set(sessionId, updated);
      return updated;
    }),
    list: vi.fn(async () => Array.from(records.values())),
    getByTask: vi.fn(async (taskId: string) =>
      Array.from(records.values()).filter((r) => r.taskId === taskId),
    ),
  };
}

function makeEventBus(): EventBusLike {
  const handlers = new Map<string, Array<(data: Record<string, unknown>) => void>>();
  return {
    on: vi.fn((event: string, handler: (data: Record<string, unknown>) => void) => {
      const list = handlers.get(event) ?? [];
      list.push(handler);
      handlers.set(event, list);
    }),
    emit: vi.fn(async (event: string, data: Record<string, unknown>) => {
      const list = handlers.get(event) ?? [];
      for (const handler of list) {
        handler(data);
      }
    }),
  };
}

// ── Tests ────────────────────────────────────────────────

describe("AgentReplay", () => {
  let store: ReplayStore;
  let eventBus: EventBusLike;
  let replay: AgentReplay;

  beforeEach(() => {
    store = makeReplayStore();
    eventBus = makeEventBus();
    replay = new AgentReplay({ replayStore: store, eventBus });
  });

  // ── Recording lifecycle ──────────────────────────────

  describe("recording lifecycle", () => {
    it("starts a recording and creates a store record", async () => {
      const record = await replay.startRecording("sess-1", "claude", { projectId: "proj-1" });
      expect(record.sessionId).toBe("sess-1");
      expect(record.agentType).toBe("claude");
      expect(store.create).toHaveBeenCalledOnce();
    });

    it("records tool calls in-flight", async () => {
      await replay.startRecording("sess-1", "claude", {});
      replay.recordToolCall("sess-1", "read_file", { path: "/src/index.ts" }, { content: "hello" });
      replay.recordToolCall("sess-1", "write_file", { path: "/src/out.ts", content: "world" });

      const result = await replay.finishRecording("sess-1", "success");
      expect(result).not.toBeNull();
      expect(result!.toolCalls).toHaveLength(2);
      expect(result!.toolCalls[0]!.toolName).toBe("read_file");
      expect(result!.toolCalls[1]!.toolName).toBe("write_file");
    });

    it("finishes recording with outcome and learnings", async () => {
      await replay.startRecording("sess-1", "claude", {});
      const result = await replay.finishRecording("sess-1", "success", ["Use smaller files"]);
      expect(result).not.toBeNull();
      expect(result!.outcome).toBe("success");
      expect(result!.learnings).toEqual(["Use smaller files"]);
    });

    it("cleans up in-flight data after finishing", async () => {
      await replay.startRecording("sess-1", "claude", {});
      await replay.finishRecording("sess-1", "success");
      // Second finish should return null because session is gone
      const second = await replay.finishRecording("sess-1", "failure");
      expect(second).toBeNull();
    });

    it("emits replay.finished event", async () => {
      await replay.startRecording("sess-1", "claude", {});
      await replay.finishRecording("sess-1", "success");
      expect(eventBus.emit).toHaveBeenCalledWith(
        "replay.finished",
        expect.objectContaining({
          sessionId: "sess-1",
          outcome: "success",
        }),
      );
    });

    it("ignores tool calls for unknown sessions", () => {
      // Should not throw
      replay.recordToolCall("nonexistent", "read_file", { path: "/foo" });
    });

    it("returns null when finishing unknown session", async () => {
      const result = await replay.finishRecording("nonexistent", "failure");
      expect(result).toBeNull();
    });
  });

  // ── Cost accumulation ────────────────────────────────

  describe("cost accumulation", () => {
    it("accumulates costs across multiple records", async () => {
      await replay.startRecording("sess-1", "claude", {});

      replay.recordCost("sess-1", {
        model: "claude-sonnet-4-6",
        promptTokens: 1000,
        completionTokens: 500,
        cost: 0.05,
      });
      replay.recordCost("sess-1", {
        model: "claude-sonnet-4-6",
        promptTokens: 2000,
        completionTokens: 1000,
        cost: 0.10,
      });

      const result = await replay.finishRecording("sess-1", "success");
      expect(result).not.toBeNull();
      expect(result!.totalCost).toBeCloseTo(0.15);
      expect(result!.costs).toHaveLength(2);
    });

    it("ignores cost records for unknown sessions", () => {
      // Should not throw
      replay.recordCost("nonexistent", {
        model: "claude-sonnet-4-6",
        promptTokens: 1000,
        completionTokens: 500,
        cost: 0.05,
      });
    });
  });

  // ── Stats calculation ────────────────────────────────

  describe("getStats", () => {
    it("returns empty stats when no sessions exist", async () => {
      const stats = await replay.getStats();
      expect(stats.totalSessions).toBe(0);
      expect(stats.successRate).toBe(0);
      expect(stats.totalCost).toBe(0);
      expect(stats.topToolCalls).toHaveLength(0);
    });

    it("calculates success rate from completed sessions", async () => {
      // Set up store to return pre-built records
      const now = new Date();
      const fiveMinAgo = new Date(now.getTime() - 5 * 60 * 1000);
      const records: ReplayRecord[] = [
        {
          id: "r1",
          sessionId: "s1",
          taskId: null,
          projectId: null,
          agentType: "claude",
          outcome: "success",
          toolCalls: [{ toolName: "read_file", args: {}, result: null, timestamp: now.toISOString() }],
          costs: [{ model: "claude-sonnet-4-6", promptTokens: 1000, completionTokens: 500, cost: 0.05 }],
          totalCost: 0.05,
          contextSnapshot: {},
          learnings: [],
          startedAt: fiveMinAgo.toISOString(),
          finishedAt: now.toISOString(),
        },
        {
          id: "r2",
          sessionId: "s2",
          taskId: null,
          projectId: null,
          agentType: "claude",
          outcome: "failure",
          toolCalls: [
            { toolName: "read_file", args: {}, result: null, timestamp: now.toISOString() },
            { toolName: "write_file", args: {}, result: null, timestamp: now.toISOString() },
          ],
          costs: [{ model: "claude-sonnet-4-6", promptTokens: 2000, completionTokens: 1000, cost: 0.10 }],
          totalCost: 0.10,
          contextSnapshot: {},
          learnings: ["something went wrong"],
          startedAt: fiveMinAgo.toISOString(),
          finishedAt: now.toISOString(),
        },
      ];

      vi.mocked(store.list).mockResolvedValueOnce(records);

      const stats = await replay.getStats();
      expect(stats.totalSessions).toBe(2);
      expect(stats.successCount).toBe(1);
      expect(stats.failureCount).toBe(1);
      expect(stats.successRate).toBe(0.5);
      expect(stats.totalCost).toBeCloseTo(0.15);
      expect(stats.avgDurationMs).toBeGreaterThan(0);
    });

    it("calculates top tool calls", async () => {
      const now = new Date();
      const records: ReplayRecord[] = [
        {
          id: "r1",
          sessionId: "s1",
          taskId: null,
          projectId: null,
          agentType: "claude",
          outcome: "success",
          toolCalls: [
            { toolName: "read_file", args: {}, result: null, timestamp: now.toISOString() },
            { toolName: "read_file", args: {}, result: null, timestamp: now.toISOString() },
            { toolName: "write_file", args: {}, result: null, timestamp: now.toISOString() },
          ],
          costs: [],
          totalCost: 0,
          contextSnapshot: {},
          learnings: [],
          startedAt: now.toISOString(),
          finishedAt: now.toISOString(),
        },
      ];

      vi.mocked(store.list).mockResolvedValueOnce(records);

      const stats = await replay.getStats();
      expect(stats.topToolCalls[0]).toEqual({ toolName: "read_file", count: 2 });
      expect(stats.topToolCalls[1]).toEqual({ toolName: "write_file", count: 1 });
    });
  });

  // ── Auto-wire ────────────────────────────────────────

  describe("autoWire", () => {
    it("registers listeners for task.completed and task.failed", () => {
      replay.autoWire();
      expect(eventBus.on).toHaveBeenCalledWith("task.completed", expect.any(Function));
      expect(eventBus.on).toHaveBeenCalledWith("task.failed", expect.any(Function));
    });

    it("finishes recording on task.completed event", async () => {
      await replay.startRecording("sess-1", "claude", {});
      replay.autoWire();

      await eventBus.emit("task.completed", { sessionId: "sess-1" });

      // Give the void promise a tick to resolve
      await new Promise((r) => setTimeout(r, 10));

      expect(store.update).toHaveBeenCalledWith(
        "sess-1",
        expect.objectContaining({ outcome: "success" }),
      );
    });

    it("finishes recording on task.failed event", async () => {
      await replay.startRecording("sess-1", "claude", {});
      replay.autoWire();

      await eventBus.emit("task.failed", { sessionId: "sess-1", reason: "timeout" });

      await new Promise((r) => setTimeout(r, 10));

      expect(store.update).toHaveBeenCalledWith(
        "sess-1",
        expect.objectContaining({ outcome: "failure", learnings: ["timeout"] }),
      );
    });

    it("ignores events without matching sessionId", async () => {
      replay.autoWire();
      await eventBus.emit("task.completed", { sessionId: "unknown" });

      await new Promise((r) => setTimeout(r, 10));

      expect(store.update).not.toHaveBeenCalled();
    });
  });

  // ── getReplay ────────────────────────────────────────

  describe("getReplay", () => {
    it("delegates to store.get", async () => {
      await replay.startRecording("sess-1", "claude", {});
      const record = await replay.getReplay("sess-1");
      expect(record).not.toBeNull();
      expect(record!.sessionId).toBe("sess-1");
    });

    it("returns null for unknown session", async () => {
      const record = await replay.getReplay("nonexistent");
      expect(record).toBeNull();
    });
  });
});
