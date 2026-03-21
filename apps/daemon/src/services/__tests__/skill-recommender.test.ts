import { describe, it, expect, vi } from "vitest";
import {
  createSkillRecommender,
  type SkillRecommenderDeps,
  type SkillRecord,
} from "../skill-recommender.js";
import type { ReplayStore, ReplayRecord } from "../../stores/replay-store.js";

// ── Mock helpers ─────────────────────────────────────────

function makeSkillStore(skills: SkillRecord[]) {
  return {
    list: vi.fn().mockResolvedValue(skills),
  };
}

function makeReplayStore(records: Map<string, ReplayRecord>): ReplayStore {
  return {
    create: vi.fn(),
    get: vi.fn(async (sessionId: string) => records.get(sessionId) ?? null),
    update: vi.fn(),
    list: vi.fn(async () => Array.from(records.values())),
    getByTask: vi.fn(async () => []),
  };
}

function makeSkill(overrides: Partial<SkillRecord> & { id: string; name: string }): SkillRecord {
  return {
    pattern: "",
    effectiveness: 0.7,
    autoInvocable: true,
    tags: [],
    description: null,
    ...overrides,
  };
}

function makeReplay(overrides: Partial<ReplayRecord> & { sessionId: string }): ReplayRecord {
  return {
    id: overrides.sessionId,
    taskId: null,
    projectId: null,
    agentType: "claude-code",
    outcome: "success",
    toolCalls: [],
    costs: [],
    totalCost: 0,
    contextSnapshot: {},
    learnings: [],
    startedAt: new Date().toISOString(),
    finishedAt: new Date().toISOString(),
    ...overrides,
  };
}

// ── Tests ────────────────────────────────────────────────

describe("SkillRecommender", () => {
  describe("recommend", () => {
    it("returns empty array when no skills exist", async () => {
      const deps: SkillRecommenderDeps = {
        skillStore: makeSkillStore([]),
        replayStore: makeReplayStore(new Map()),
      };

      const recommender = createSkillRecommender(deps);
      const result = await recommender.recommend("fix the auth bug");

      expect(result).toEqual([]);
    });

    it("recommends skills with matching keywords", async () => {
      const skills = [
        makeSkill({
          id: "s1",
          name: "auth-implementation",
          pattern: "authentication login session",
          description: "Implements authentication with JWT tokens",
          effectiveness: 0.9,
        }),
        makeSkill({
          id: "s2",
          name: "database-migration",
          pattern: "database schema migration alter table",
          description: "Database migration patterns",
          effectiveness: 0.8,
        }),
      ];

      const deps: SkillRecommenderDeps = {
        skillStore: makeSkillStore(skills),
        replayStore: makeReplayStore(new Map()),
      };

      const recommender = createSkillRecommender(deps);
      const result = await recommender.recommend("implement authentication and login");

      expect(result.length).toBeGreaterThan(0);
      expect(result[0]!.skillId).toBe("s1");
      expect(result[0]!.skillName).toBe("auth-implementation");
      expect(result[0]!.relevance).toBeGreaterThan(0);
    });

    it("skips low-effectiveness skills", async () => {
      const skills = [
        makeSkill({
          id: "s1",
          name: "broken-skill",
          pattern: "authentication login",
          effectiveness: 0.1, // below 0.3 threshold
        }),
      ];

      const deps: SkillRecommenderDeps = {
        skillStore: makeSkillStore(skills),
        replayStore: makeReplayStore(new Map()),
      };

      const recommender = createSkillRecommender(deps);
      const result = await recommender.recommend("implement authentication");

      expect(result).toEqual([]);
    });

    it("returns at most 5 recommendations", async () => {
      const skills = Array.from({ length: 10 }, (_, i) =>
        makeSkill({
          id: `s${i}`,
          name: `skill-${i}`,
          pattern: "common pattern words here",
          description: "common description words here",
          effectiveness: 0.8,
        }),
      );

      const deps: SkillRecommenderDeps = {
        skillStore: makeSkillStore(skills),
        replayStore: makeReplayStore(new Map()),
      };

      const recommender = createSkillRecommender(deps);
      const result = await recommender.recommend("common pattern words");

      expect(result.length).toBeLessThanOrEqual(5);
    });

    it("sorts results by relevance descending", async () => {
      const skills = [
        makeSkill({
          id: "s1",
          name: "auth-implementation",
          pattern: "auth login jwt token session implement",
          description: "Implements authentication login with jwt tokens",
          effectiveness: 0.9,
        }),
        makeSkill({
          id: "s2",
          name: "auth-testing",
          pattern: "auth login testing verify",
          description: "Testing authentication login flows",
          effectiveness: 0.9,
        }),
      ];

      const deps: SkillRecommenderDeps = {
        skillStore: makeSkillStore(skills),
        replayStore: makeReplayStore(new Map()),
      };

      const recommender = createSkillRecommender(deps);
      const result = await recommender.recommend("implement auth login with jwt token");

      expect(result.length).toBe(2);
      expect(result[0]!.relevance).toBeGreaterThanOrEqual(result[1]!.relevance);
    });

    it("passes projectId filter to skill store", async () => {
      const skillStore = makeSkillStore([]);

      const deps: SkillRecommenderDeps = {
        skillStore,
        replayStore: makeReplayStore(new Map()),
      };

      const recommender = createSkillRecommender(deps);
      await recommender.recommend("something", "project-123");

      expect(skillStore.list).toHaveBeenCalledWith({ projectId: "project-123" });
    });

    it("boosts relevance by effectiveness score", async () => {
      const skills = [
        makeSkill({
          id: "s1",
          name: "same-keywords",
          pattern: "testing unit test",
          effectiveness: 0.9, // high
        }),
        makeSkill({
          id: "s2",
          name: "same-keywords",
          pattern: "testing unit test",
          effectiveness: 0.4, // low
        }),
      ];

      const deps: SkillRecommenderDeps = {
        skillStore: makeSkillStore(skills),
        replayStore: makeReplayStore(new Map()),
      };

      const recommender = createSkillRecommender(deps);
      const result = await recommender.recommend("write unit test");

      expect(result.length).toBe(2);
      // Higher effectiveness should rank higher
      expect(result[0]!.skillId).toBe("s1");
    });
  });

  describe("extractFromReplay", () => {
    it("returns empty array when replay not found", async () => {
      const deps: SkillRecommenderDeps = {
        skillStore: makeSkillStore([]),
        replayStore: makeReplayStore(new Map()),
      };

      const recommender = createSkillRecommender(deps);
      const result = await recommender.extractFromReplay("nonexistent");

      expect(result).toEqual([]);
    });

    it("returns empty array for failed sessions", async () => {
      const records = new Map<string, ReplayRecord>();
      records.set(
        "s1",
        makeReplay({ sessionId: "s1", outcome: "failure" }),
      );

      const deps: SkillRecommenderDeps = {
        skillStore: makeSkillStore([]),
        replayStore: makeReplayStore(records),
      };

      const recommender = createSkillRecommender(deps);
      const result = await recommender.extractFromReplay("s1");

      expect(result).toEqual([]);
    });

    it("returns empty array for sessions with fewer than 2 tool calls", async () => {
      const records = new Map<string, ReplayRecord>();
      records.set(
        "s1",
        makeReplay({
          sessionId: "s1",
          toolCalls: [
            {
              toolName: "read_file",
              args: { path: "/src/test.ts" },
              result: null,
              timestamp: new Date().toISOString(),
            },
          ],
        }),
      );

      const deps: SkillRecommenderDeps = {
        skillStore: makeSkillStore([]),
        replayStore: makeReplayStore(records),
      };

      const recommender = createSkillRecommender(deps);
      const result = await recommender.extractFromReplay("s1");

      expect(result).toEqual([]);
    });

    it("identifies repeated tool patterns", async () => {
      const records = new Map<string, ReplayRecord>();
      records.set(
        "s1",
        makeReplay({
          sessionId: "s1",
          toolCalls: [
            { toolName: "read_file", args: {}, result: null, timestamp: new Date().toISOString() },
            { toolName: "edit_file", args: {}, result: null, timestamp: new Date().toISOString() },
            { toolName: "read_file", args: {}, result: null, timestamp: new Date().toISOString() },
            { toolName: "edit_file", args: {}, result: null, timestamp: new Date().toISOString() },
          ],
        }),
      );

      const deps: SkillRecommenderDeps = {
        skillStore: makeSkillStore([]),
        replayStore: makeReplayStore(records),
      };

      const recommender = createSkillRecommender(deps);
      const result = await recommender.extractFromReplay("s1");

      expect(result.length).toBeGreaterThan(0);
      const toolPattern = result.find((p) => p.pattern.includes("Tool sequence"));
      expect(toolPattern).toBeDefined();
      expect(toolPattern!.description).toContain("read_file");
      expect(toolPattern!.description).toContain("edit_file");
    });

    it("extracts file type patterns from tool arguments", async () => {
      const records = new Map<string, ReplayRecord>();
      records.set(
        "s1",
        makeReplay({
          sessionId: "s1",
          toolCalls: [
            { toolName: "read_file", args: { path: "/src/auth.ts" }, result: null, timestamp: new Date().toISOString() },
            { toolName: "edit_file", args: { path: "/src/auth.test.ts" }, result: null, timestamp: new Date().toISOString() },
          ],
        }),
      );

      const deps: SkillRecommenderDeps = {
        skillStore: makeSkillStore([]),
        replayStore: makeReplayStore(records),
      };

      const recommender = createSkillRecommender(deps);
      const result = await recommender.extractFromReplay("s1");

      const filePattern = result.find((p) => p.pattern.includes("File types"));
      expect(filePattern).toBeDefined();
      expect(filePattern!.pattern).toContain(".ts");
    });

    it("extracts learnings from replay", async () => {
      const records = new Map<string, ReplayRecord>();
      records.set(
        "s1",
        makeReplay({
          sessionId: "s1",
          learnings: ["Always run tests after changing auth module"],
          toolCalls: [
            { toolName: "read_file", args: {}, result: null, timestamp: new Date().toISOString() },
            { toolName: "edit_file", args: {}, result: null, timestamp: new Date().toISOString() },
          ],
        }),
      );

      const deps: SkillRecommenderDeps = {
        skillStore: makeSkillStore([]),
        replayStore: makeReplayStore(records),
      };

      const recommender = createSkillRecommender(deps);
      const result = await recommender.extractFromReplay("s1");

      const learningPattern = result.find((p) => p.pattern.includes("Learnings"));
      expect(learningPattern).toBeDefined();
      expect(learningPattern!.description).toContain("Always run tests");
    });
  });
});
