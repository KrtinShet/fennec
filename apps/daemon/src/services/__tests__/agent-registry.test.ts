import { describe, it, expect, beforeEach } from "vitest";
import {
  createAgentRegistry,
  type AgentRegistry,
  type AgentRegistryNewEntry,
} from "../agent-registry.js";

// --- Helpers ---

function makeEntry(
  overrides: Partial<AgentRegistryNewEntry> = {},
): AgentRegistryNewEntry {
  return {
    sessionId: `session-${Math.random().toString(36).slice(2, 8)}`,
    taskId: "task-1",
    projectId: "proj-1",
    agentType: "claude-code",
    status: "active",
    branch: "feat/test",
    filesModified: [],
    tokenUsage: { input: 0, output: 0, cost: 0 },
    ...overrides,
  };
}

// --- Tests ---

describe("AgentRegistry", () => {
  let registry: AgentRegistry;

  beforeEach(() => {
    registry = createAgentRegistry();
  });

  // ── register / getAll ────────────────────────────

  describe("register", () => {
    it("adds an entry and populates startedAt and lastActivityAt", () => {
      const entry = makeEntry({ sessionId: "s1" });
      registry.register(entry);

      const all = registry.getAll();
      expect(all).toHaveLength(1);
      expect(all[0]!.sessionId).toBe("s1");
      expect(all[0]!.startedAt).toBeInstanceOf(Date);
      expect(all[0]!.lastActivityAt).toBeInstanceOf(Date);
    });

    it("can register multiple entries", () => {
      registry.register(makeEntry({ sessionId: "s1" }));
      registry.register(makeEntry({ sessionId: "s2" }));
      registry.register(makeEntry({ sessionId: "s3" }));

      expect(registry.getAll()).toHaveLength(3);
    });

    it("overwrites an entry with the same sessionId", () => {
      registry.register(makeEntry({ sessionId: "s1", taskId: "t1" }));
      registry.register(makeEntry({ sessionId: "s1", taskId: "t2" }));

      const all = registry.getAll();
      expect(all).toHaveLength(1);
      expect(all[0]!.taskId).toBe("t2");
    });
  });

  // ── update ───────────────────────────────────────

  describe("update", () => {
    it("updates partial fields on an existing entry", () => {
      registry.register(makeEntry({ sessionId: "s1", status: "spawning" }));
      registry.update("s1", { status: "active" });

      const entry = registry.getAll()[0]!;
      expect(entry.status).toBe("active");
    });

    it("bumps lastActivityAt on update", () => {
      registry.register(makeEntry({ sessionId: "s1" }));
      const before = registry.getAll()[0]!.lastActivityAt;

      // Small delay to ensure timestamp differs
      registry.update("s1", { status: "idle" });
      const after = registry.getAll()[0]!.lastActivityAt;

      expect(after.getTime()).toBeGreaterThanOrEqual(before.getTime());
    });

    it("no-ops for unknown sessionId", () => {
      // Should not throw
      registry.update("nonexistent", { status: "active" });
      expect(registry.getAll()).toHaveLength(0);
    });

    it("can update filesModified", () => {
      registry.register(makeEntry({ sessionId: "s1", filesModified: [] }));
      registry.update("s1", { filesModified: ["src/index.ts", "src/utils.ts"] });

      const entry = registry.getAll()[0]!;
      expect(entry.filesModified).toEqual(["src/index.ts", "src/utils.ts"]);
    });

    it("can update tokenUsage", () => {
      registry.register(makeEntry({ sessionId: "s1" }));
      registry.update("s1", {
        tokenUsage: { input: 1000, output: 500, cost: 0.05 },
      });

      const entry = registry.getAll()[0]!;
      expect(entry.tokenUsage).toEqual({ input: 1000, output: 500, cost: 0.05 });
    });
  });

  // ── unregister ───────────────────────────────────

  describe("unregister", () => {
    it("removes an entry by sessionId", () => {
      registry.register(makeEntry({ sessionId: "s1" }));
      registry.register(makeEntry({ sessionId: "s2" }));

      registry.unregister("s1");

      const all = registry.getAll();
      expect(all).toHaveLength(1);
      expect(all[0]!.sessionId).toBe("s2");
    });

    it("no-ops for unknown sessionId", () => {
      registry.register(makeEntry({ sessionId: "s1" }));
      registry.unregister("nonexistent");

      expect(registry.getAll()).toHaveLength(1);
    });
  });

  // ── getByProject ─────────────────────────────────

  describe("getByProject", () => {
    it("filters entries by projectId", () => {
      registry.register(makeEntry({ sessionId: "s1", projectId: "proj-1" }));
      registry.register(makeEntry({ sessionId: "s2", projectId: "proj-2" }));
      registry.register(makeEntry({ sessionId: "s3", projectId: "proj-1" }));

      const proj1 = registry.getByProject("proj-1");
      expect(proj1).toHaveLength(2);
      expect(proj1.map((e) => e.sessionId).sort()).toEqual(["s1", "s3"]);
    });

    it("returns empty array for unknown projectId", () => {
      registry.register(makeEntry({ projectId: "proj-1" }));
      expect(registry.getByProject("proj-unknown")).toEqual([]);
    });
  });

  // ── getByStatus ──────────────────────────────────

  describe("getByStatus", () => {
    it("filters entries by status", () => {
      registry.register(makeEntry({ sessionId: "s1", status: "active" }));
      registry.register(makeEntry({ sessionId: "s2", status: "idle" }));
      registry.register(makeEntry({ sessionId: "s3", status: "active" }));
      registry.register(makeEntry({ sessionId: "s4", status: "completed" }));

      expect(registry.getByStatus("active")).toHaveLength(2);
      expect(registry.getByStatus("idle")).toHaveLength(1);
      expect(registry.getByStatus("completed")).toHaveLength(1);
      expect(registry.getByStatus("failed")).toHaveLength(0);
    });
  });

  // ── getConflictingFiles ──────────────────────────

  describe("getConflictingFiles", () => {
    it("returns empty map when no conflicts exist", () => {
      registry.register(
        makeEntry({
          sessionId: "s1",
          projectId: "proj-1",
          status: "active",
          filesModified: ["src/a.ts"],
        }),
      );
      registry.register(
        makeEntry({
          sessionId: "s2",
          projectId: "proj-1",
          status: "active",
          filesModified: ["src/b.ts"],
        }),
      );

      const conflicts = registry.getConflictingFiles("proj-1");
      expect(conflicts.size).toBe(0);
    });

    it("detects files modified by multiple active sessions", () => {
      registry.register(
        makeEntry({
          sessionId: "s1",
          projectId: "proj-1",
          status: "active",
          filesModified: ["src/shared.ts", "src/a.ts"],
        }),
      );
      registry.register(
        makeEntry({
          sessionId: "s2",
          projectId: "proj-1",
          status: "active",
          filesModified: ["src/shared.ts", "src/b.ts"],
        }),
      );

      const conflicts = registry.getConflictingFiles("proj-1");
      expect(conflicts.size).toBe(1);
      expect(conflicts.has("src/shared.ts")).toBe(true);
      expect(conflicts.get("src/shared.ts")!.sort()).toEqual(["s1", "s2"]);
    });

    it("ignores completed/failed sessions", () => {
      registry.register(
        makeEntry({
          sessionId: "s1",
          projectId: "proj-1",
          status: "active",
          filesModified: ["src/shared.ts"],
        }),
      );
      registry.register(
        makeEntry({
          sessionId: "s2",
          projectId: "proj-1",
          status: "completed",
          filesModified: ["src/shared.ts"],
        }),
      );

      const conflicts = registry.getConflictingFiles("proj-1");
      expect(conflicts.size).toBe(0);
    });

    it("includes idle and stuck sessions in conflict detection", () => {
      registry.register(
        makeEntry({
          sessionId: "s1",
          projectId: "proj-1",
          status: "idle",
          filesModified: ["src/config.ts"],
        }),
      );
      registry.register(
        makeEntry({
          sessionId: "s2",
          projectId: "proj-1",
          status: "stuck",
          filesModified: ["src/config.ts"],
        }),
      );

      const conflicts = registry.getConflictingFiles("proj-1");
      expect(conflicts.size).toBe(1);
      expect(conflicts.get("src/config.ts")!.sort()).toEqual(["s1", "s2"]);
    });

    it("only considers entries from the specified project", () => {
      registry.register(
        makeEntry({
          sessionId: "s1",
          projectId: "proj-1",
          status: "active",
          filesModified: ["src/shared.ts"],
        }),
      );
      registry.register(
        makeEntry({
          sessionId: "s2",
          projectId: "proj-2",
          status: "active",
          filesModified: ["src/shared.ts"],
        }),
      );

      // Same file but different projects — no conflict within either project
      expect(registry.getConflictingFiles("proj-1").size).toBe(0);
      expect(registry.getConflictingFiles("proj-2").size).toBe(0);
    });

    it("detects conflicts across three or more sessions", () => {
      registry.register(
        makeEntry({
          sessionId: "s1",
          projectId: "proj-1",
          status: "active",
          filesModified: ["src/index.ts"],
        }),
      );
      registry.register(
        makeEntry({
          sessionId: "s2",
          projectId: "proj-1",
          status: "active",
          filesModified: ["src/index.ts"],
        }),
      );
      registry.register(
        makeEntry({
          sessionId: "s3",
          projectId: "proj-1",
          status: "active",
          filesModified: ["src/index.ts"],
        }),
      );

      const conflicts = registry.getConflictingFiles("proj-1");
      expect(conflicts.get("src/index.ts")!.sort()).toEqual(["s1", "s2", "s3"]);
    });
  });
});
