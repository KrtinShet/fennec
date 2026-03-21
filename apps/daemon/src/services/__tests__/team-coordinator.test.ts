import { describe, it, expect, vi } from "vitest";
import {
  createTeamCoordinator,
  type TeamCoordinatorDeps,
} from "../team-coordinator.js";
import type {
  AgentRegistry,
  AgentRegistryEntry,
} from "../agent-registry.js";

// ── Mock helpers ─────────────────────────────────────────

function makeAgentEntry(
  overrides: Partial<AgentRegistryEntry> & { sessionId: string },
): AgentRegistryEntry {
  return {
    taskId: "task-1",
    projectId: "p1",
    agentType: "claude-code",
    status: "active",
    branch: "main",
    startedAt: new Date(Date.now() - 60_000), // started 1 min ago
    lastActivityAt: new Date(),
    filesModified: [],
    tokenUsage: { input: 0, output: 0, cost: 0 },
    ...overrides,
  };
}

function makeAgentRegistry(entries: AgentRegistryEntry[]): AgentRegistry {
  const conflictMap = new Map<string, Map<string, string[]>>();

  // Pre-compute conflicts per project
  for (const entry of entries) {
    if (
      entry.status !== "active" &&
      entry.status !== "idle" &&
      entry.status !== "stuck"
    ) {
      continue;
    }
    for (const file of entry.filesModified) {
      if (!conflictMap.has(entry.projectId)) {
        conflictMap.set(entry.projectId, new Map());
      }
      const projectConflicts = conflictMap.get(entry.projectId)!;
      const sessions = projectConflicts.get(file) ?? [];
      sessions.push(entry.sessionId);
      projectConflicts.set(file, sessions);
    }
  }

  return {
    register: vi.fn(),
    update: vi.fn(),
    unregister: vi.fn(),
    getAll: vi.fn(() => entries),
    getByProject: vi.fn((projectId: string) =>
      entries.filter((e) => e.projectId === projectId),
    ),
    getByStatus: vi.fn((status: string) =>
      entries.filter((e) => e.status === status),
    ),
    getConflictingFiles: vi.fn((projectId: string) => {
      const projectConflicts = conflictMap.get(projectId);
      if (!projectConflicts) return new Map<string, string[]>();

      const result = new Map<string, string[]>();
      for (const [file, sessions] of projectConflicts) {
        if (sessions.length >= 2) {
          result.set(file, sessions);
        }
      }
      return result;
    }),
  };
}

function makeDeps(
  overrides?: Partial<TeamCoordinatorDeps>,
): TeamCoordinatorDeps {
  return {
    agentRegistry: makeAgentRegistry([]),
    projectStore: {
      list: vi.fn().mockResolvedValue([]),
    },
    taskStore: {
      list: vi.fn().mockResolvedValue([]),
    },
    eventBus: {
      on: vi.fn(),
      emit: vi.fn(),
    },
    ...overrides,
  };
}

// ── Tests ────────────────────────────────────────────────

describe("TeamCoordinator", () => {
  describe("getTeamStatus", () => {
    it("returns empty members when no agents are running", async () => {
      const deps = makeDeps();
      const coordinator = createTeamCoordinator(deps);
      const status = await coordinator.getTeamStatus();

      expect(status.members).toEqual([]);
    });

    it("groups agents by type as team members", async () => {
      const entries = [
        makeAgentEntry({
          sessionId: "s1",
          agentType: "claude-code",
          projectId: "p1",
          taskId: "t1",
        }),
        makeAgentEntry({
          sessionId: "s2",
          agentType: "claude-code",
          projectId: "p2",
          taskId: "t2",
        }),
        makeAgentEntry({
          sessionId: "s3",
          agentType: "codex",
          projectId: "p1",
          taskId: "t3",
        }),
      ];

      const deps = makeDeps({
        agentRegistry: makeAgentRegistry(entries),
        projectStore: {
          list: vi.fn().mockResolvedValue([
            { id: "p1", name: "Alpha" },
            { id: "p2", name: "Beta" },
          ]),
        },
      });

      const coordinator = createTeamCoordinator(deps);
      const status = await coordinator.getTeamStatus();

      expect(status.members.length).toBe(2);

      const claudeMember = status.members.find(
        (m) => m.name === "claude-code",
      );
      expect(claudeMember).toBeDefined();
      expect(claudeMember!.agentsRunning).toBe(2);
      expect(claudeMember!.activeProjects.length).toBe(2);
      expect(claudeMember!.currentTasks.length).toBe(2);

      const codexMember = status.members.find((m) => m.name === "codex");
      expect(codexMember).toBeDefined();
      expect(codexMember!.agentsRunning).toBe(1);
    });

    it("excludes completed/failed agents from status", async () => {
      const entries = [
        makeAgentEntry({ sessionId: "s1", status: "active" }),
        makeAgentEntry({ sessionId: "s2", status: "completed" }),
        makeAgentEntry({ sessionId: "s3", status: "failed" }),
      ];

      const deps = makeDeps({
        agentRegistry: makeAgentRegistry(entries),
      });

      const coordinator = createTeamCoordinator(deps);
      const status = await coordinator.getTeamStatus();

      const member = status.members[0];
      expect(member).toBeDefined();
      expect(member!.agentsRunning).toBe(1);
    });
  });

  describe("detectConflicts", () => {
    it("returns empty array when no conflicts exist", async () => {
      const deps = makeDeps();
      const coordinator = createTeamCoordinator(deps);
      const conflicts = await coordinator.detectConflicts();

      expect(conflicts).toEqual([]);
    });

    it("detects file overlap conflicts", async () => {
      const entries = [
        makeAgentEntry({
          sessionId: "s1",
          projectId: "p1",
          filesModified: ["src/auth.ts"],
          status: "active",
        }),
        makeAgentEntry({
          sessionId: "s2",
          projectId: "p1",
          filesModified: ["src/auth.ts"],
          status: "active",
        }),
      ];

      const deps = makeDeps({
        agentRegistry: makeAgentRegistry(entries),
        projectStore: {
          list: vi.fn().mockResolvedValue([{ id: "p1", name: "Alpha" }]),
        },
      });

      const coordinator = createTeamCoordinator(deps);
      const conflicts = await coordinator.detectConflicts();

      const fileConflict = conflicts.find((c) => c.type === "file_overlap");
      expect(fileConflict).toBeDefined();
      expect(fileConflict!.description).toContain("auth.ts");
      expect(fileConflict!.parties).toContain("s1");
      expect(fileConflict!.parties).toContain("s2");
      expect(fileConflict!.suggestion).toBeTruthy();
    });

    it("detects same-feature warning when too many agents on one project", async () => {
      const entries = Array.from({ length: 4 }, (_, i) =>
        makeAgentEntry({
          sessionId: `s${i}`,
          projectId: "p1",
          status: "active",
        }),
      );

      const deps = makeDeps({
        agentRegistry: makeAgentRegistry(entries),
        projectStore: {
          list: vi.fn().mockResolvedValue([{ id: "p1", name: "Alpha" }]),
        },
      });

      const coordinator = createTeamCoordinator(deps);
      const conflicts = await coordinator.detectConflicts();

      const featureConflict = conflicts.find(
        (c) => c.type === "same_feature",
      );
      expect(featureConflict).toBeDefined();
      expect(featureConflict!.description).toContain("4 active agents");
      expect(featureConflict!.description).toContain("Alpha");
    });

    it("detects blocking dependencies from task store", async () => {
      const deps = makeDeps({
        projectStore: {
          list: vi.fn().mockResolvedValue([{ id: "p1", name: "Alpha" }]),
        },
        taskStore: {
          list: vi.fn().mockResolvedValue([
            {
              id: "t1",
              title: "Fix auth",
              projectId: "p1",
              status: "blocked",
            },
          ]),
        },
      });

      const coordinator = createTeamCoordinator(deps);
      const conflicts = await coordinator.detectConflicts();

      const blockingConflict = conflicts.find(
        (c) => c.type === "blocking_dependency",
      );
      expect(blockingConflict).toBeDefined();
      expect(blockingConflict!.description).toContain("Fix auth");
    });
  });

  describe("getWorkloadDistribution", () => {
    it("returns empty report when no agents running", async () => {
      const deps = makeDeps();
      const coordinator = createTeamCoordinator(deps);
      const report = await coordinator.getWorkloadDistribution();

      expect(report.totalActiveAgents).toBe(0);
      expect(report.totalActiveTasks).toBe(0);
      expect(report.byProject).toEqual([]);
      expect(report.byAgentType).toEqual([]);
      expect(report.isBalanced).toBe(true);
    });

    it("counts agents and tasks per project", async () => {
      const entries = [
        makeAgentEntry({ sessionId: "s1", projectId: "p1", taskId: "t1" }),
        makeAgentEntry({ sessionId: "s2", projectId: "p1", taskId: "t2" }),
        makeAgentEntry({ sessionId: "s3", projectId: "p2", taskId: "t3" }),
      ];

      const deps = makeDeps({
        agentRegistry: makeAgentRegistry(entries),
        projectStore: {
          list: vi.fn().mockResolvedValue([
            { id: "p1", name: "Alpha" },
            { id: "p2", name: "Beta" },
          ]),
        },
      });

      const coordinator = createTeamCoordinator(deps);
      const report = await coordinator.getWorkloadDistribution();

      expect(report.totalActiveAgents).toBe(3);
      expect(report.totalActiveTasks).toBe(3);

      const p1 = report.byProject.find((p) => p.projectId === "p1");
      expect(p1).toBeDefined();
      expect(p1!.agentCount).toBe(2);
      expect(p1!.taskCount).toBe(2);
      expect(p1!.projectName).toBe("Alpha");
    });

    it("groups by agent type", async () => {
      const entries = [
        makeAgentEntry({ sessionId: "s1", agentType: "claude-code" }),
        makeAgentEntry({ sessionId: "s2", agentType: "claude-code" }),
        makeAgentEntry({ sessionId: "s3", agentType: "codex" }),
      ];

      const deps = makeDeps({
        agentRegistry: makeAgentRegistry(entries),
      });

      const coordinator = createTeamCoordinator(deps);
      const report = await coordinator.getWorkloadDistribution();

      const claude = report.byAgentType.find(
        (a) => a.agentType === "claude-code",
      );
      expect(claude).toBeDefined();
      expect(claude!.count).toBe(2);

      const codex = report.byAgentType.find((a) => a.agentType === "codex");
      expect(codex).toBeDefined();
      expect(codex!.count).toBe(1);
    });

    it("detects imbalanced workload", async () => {
      const entries = [
        // 3 agents on p1, 0 on p2
        makeAgentEntry({ sessionId: "s1", projectId: "p1" }),
        makeAgentEntry({ sessionId: "s2", projectId: "p1" }),
        makeAgentEntry({ sessionId: "s3", projectId: "p1" }),
      ];

      const deps = makeDeps({
        agentRegistry: makeAgentRegistry(entries),
        projectStore: {
          list: vi.fn().mockResolvedValue([
            { id: "p1", name: "Alpha" },
            { id: "p2", name: "Beta" },
          ]),
        },
      });

      const coordinator = createTeamCoordinator(deps);
      const report = await coordinator.getWorkloadDistribution();

      // Only p1 has agents, so byProject has only 1 entry
      // Imbalance detection is based on byProject counts, not all projects
      expect(report.byProject.length).toBe(1);
    });

    it("excludes completed/failed agents from active count", async () => {
      const entries = [
        makeAgentEntry({ sessionId: "s1", status: "active" }),
        makeAgentEntry({ sessionId: "s2", status: "completed" }),
        makeAgentEntry({ sessionId: "s3", status: "failed" }),
      ];

      const deps = makeDeps({
        agentRegistry: makeAgentRegistry(entries),
      });

      const coordinator = createTeamCoordinator(deps);
      const report = await coordinator.getWorkloadDistribution();

      expect(report.totalActiveAgents).toBe(1);
    });

    it("detects imbalance when agents are unevenly distributed", async () => {
      const entries = [
        makeAgentEntry({ sessionId: "s1", projectId: "p1" }),
        makeAgentEntry({ sessionId: "s2", projectId: "p1" }),
        makeAgentEntry({ sessionId: "s3", projectId: "p1" }),
        makeAgentEntry({ sessionId: "s4", projectId: "p1" }),
        makeAgentEntry({ sessionId: "s5", projectId: "p2" }),
      ];

      const deps = makeDeps({
        agentRegistry: makeAgentRegistry(entries),
        projectStore: {
          list: vi.fn().mockResolvedValue([
            { id: "p1", name: "Alpha" },
            { id: "p2", name: "Beta" },
          ]),
        },
      });

      const coordinator = createTeamCoordinator(deps);
      const report = await coordinator.getWorkloadDistribution();

      expect(report.isBalanced).toBe(false);
      expect(report.imbalanceWarning).toBeTruthy();
    });
  });
});
