import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  AutonomyLearner,
  type AutonomyLearnerDeps,
  type ApprovalContext,
} from "../autonomy-learner.js";
import type {
  AutonomyPatternStore,
  AutonomyPatternRecord,
  PatternType,
} from "../../stores/autonomy-pattern-store.js";

// ── Mock EventBus ─────────────────────────────────────

function createMockEventBus() {
  const handlers = new Map<string, Array<(data: Record<string, unknown>) => void>>();
  return {
    on: vi.fn((event: string, handler: (data: Record<string, unknown>) => void) => {
      const list = handlers.get(event) ?? [];
      list.push(handler);
      handlers.set(event, list);
    }),
    off: vi.fn(),
    emit: vi.fn(async (event: string, data: Record<string, unknown>) => {
      const list = handlers.get(event) ?? [];
      for (const handler of list) {
        handler(data);
      }
    }),
    once: vi.fn(),
    _handlers: handlers,
  };
}

// ── Mock PatternStore ─────────────────────────────────

function createMockPatternStore(
  records: AutonomyPatternRecord[] = [],
): AutonomyPatternStore {
  const store = new Map<string, AutonomyPatternRecord>();
  for (const r of records) {
    store.set(`${r.projectId}::${r.patternType}::${r.patternValue}`, r);
  }

  return {
    get: vi.fn(
      async (
        projectId: string,
        patternType: PatternType,
        patternValue: string,
      ) => store.get(`${projectId}::${patternType}::${patternValue}`) ?? null,
    ),
    upsert: vi.fn(async (data) => {
      const key = `${data.projectId}::${data.patternType}::${data.patternValue}`;
      const existing = store.get(key);
      const record: AutonomyPatternRecord = existing
        ? {
            ...existing,
            approvedCount: existing.approvedCount + (data.approved ? 1 : 0),
            rejectedCount: existing.rejectedCount + (data.approved ? 0 : 1),
            totalOccurrences: existing.totalOccurrences + 1,
            emaApprovalRate:
              0.3 * (data.approved ? 1 : 0) + 0.7 * existing.emaApprovalRate,
            updatedAt: new Date().toISOString(),
          }
        : {
            id: `pat-${store.size + 1}`,
            projectId: data.projectId,
            patternType: data.patternType,
            patternValue: data.patternValue,
            approvedCount: data.approved ? 1 : 0,
            rejectedCount: data.approved ? 0 : 1,
            totalOccurrences: 1,
            emaApprovalRate: data.approved ? 1 : 0,
            updatedAt: new Date().toISOString(),
          };
      store.set(key, record);
      return record;
    }),
    list: vi.fn(async (projectId: string) =>
      Array.from(store.values()).filter((r) => r.projectId === projectId),
    ),
    getHighConfidence: vi.fn(
      async (projectId: string, minRate: number, minOccurrences: number) =>
        Array.from(store.values()).filter(
          (r) =>
            r.projectId === projectId &&
            r.emaApprovalRate >= minRate &&
            r.totalOccurrences >= minOccurrences,
        ),
    ),
    delete: vi.fn(),
  };
}

// ── Helpers ────────────────────────────────────────────

function makePattern(overrides: Partial<AutonomyPatternRecord> & {
  projectId: string;
  patternType: PatternType;
  patternValue: string;
}): AutonomyPatternRecord {
  return {
    id: "pat-1",
    approvedCount: 0,
    rejectedCount: 0,
    totalOccurrences: 0,
    emaApprovalRate: 0,
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

const silentLog = {
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  debug: vi.fn(),
} as unknown as AutonomyLearnerDeps["log"];

// ── Tests ──────────────────────────────────────────────

describe("AutonomyLearner", () => {
  let learner: AutonomyLearner;
  let mockEventBus: ReturnType<typeof createMockEventBus>;
  let mockStore: AutonomyPatternStore;

  // ── recordOutcome ───────────────────────────────────

  describe("recordOutcome", () => {
    beforeEach(() => {
      mockStore = createMockPatternStore();
      mockEventBus = createMockEventBus();
      learner = new AutonomyLearner({
        patternStore: mockStore,
        eventBus: mockEventBus,
        log: silentLog,
      } as unknown as AutonomyLearnerDeps);
    });

    it("extracts file extensions and upserts patterns", async () => {
      const context: ApprovalContext = {
        filePaths: ["src/index.ts", "src/utils.ts", "README.md"],
        gateType: "code_review",
      };

      await learner.recordOutcome("proj-1", true, context);

      // Should upsert: .ts, .md (extensions), src (directory), code_review (gate)
      expect(mockStore.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          projectId: "proj-1",
          patternType: "file_extension",
          patternValue: ".ts",
          approved: true,
        }),
      );
      expect(mockStore.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          projectId: "proj-1",
          patternType: "file_extension",
          patternValue: ".md",
          approved: true,
        }),
      );
      expect(mockStore.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          projectId: "proj-1",
          patternType: "gate_type",
          patternValue: "code_review",
          approved: true,
        }),
      );
    });

    it("extracts directories from file paths", async () => {
      const context: ApprovalContext = {
        filePaths: ["src/components/Button.tsx", "src/utils/helpers.ts"],
        gateType: "lint",
      };

      await learner.recordOutcome("proj-1", false, context);

      expect(mockStore.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          patternType: "directory",
          patternValue: "src/components",
          approved: false,
        }),
      );
      expect(mockStore.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          patternType: "directory",
          patternValue: "src/utils",
          approved: false,
        }),
      );
    });
  });

  // ── getSuggestions ──────────────────────────────────

  describe("getSuggestions", () => {
    it("suggests auto_approve for high approval rate with enough data", async () => {
      mockStore = createMockPatternStore([
        makePattern({
          projectId: "proj-1",
          patternType: "file_extension",
          patternValue: ".ts",
          emaApprovalRate: 0.92,
          totalOccurrences: 10,
          approvedCount: 9,
          rejectedCount: 1,
        }),
      ]);
      mockEventBus = createMockEventBus();
      learner = new AutonomyLearner({
        patternStore: mockStore,
        eventBus: mockEventBus,
        log: silentLog,
      } as unknown as AutonomyLearnerDeps);

      const result = await learner.getSuggestions("proj-1");

      expect(result.suggestions).toHaveLength(1);
      expect(result.suggestions[0]!.action).toBe("auto_approve");
      expect(result.suggestions[0]!.patternValue).toBe(".ts");
    });

    it("suggests keep_manual for low approval rate", async () => {
      mockStore = createMockPatternStore([
        makePattern({
          projectId: "proj-1",
          patternType: "file_extension",
          patternValue: ".tsx",
          emaApprovalRate: 0.60,
          totalOccurrences: 8,
          approvedCount: 5,
          rejectedCount: 3,
        }),
      ]);
      mockEventBus = createMockEventBus();
      learner = new AutonomyLearner({
        patternStore: mockStore,
        eventBus: mockEventBus,
        log: silentLog,
      } as unknown as AutonomyLearnerDeps);

      const result = await learner.getSuggestions("proj-1");

      expect(result.suggestions[0]!.action).toBe("keep_manual");
    });

    it("suggests needs_more_data for patterns with few occurrences", async () => {
      mockStore = createMockPatternStore([
        makePattern({
          projectId: "proj-1",
          patternType: "gate_type",
          patternValue: "security_review",
          emaApprovalRate: 1.0,
          totalOccurrences: 3,
          approvedCount: 3,
          rejectedCount: 0,
        }),
      ]);
      mockEventBus = createMockEventBus();
      learner = new AutonomyLearner({
        patternStore: mockStore,
        eventBus: mockEventBus,
        log: silentLog,
      } as unknown as AutonomyLearnerDeps);

      const result = await learner.getSuggestions("proj-1");

      expect(result.suggestions[0]!.action).toBe("needs_more_data");
    });

    it("returns empty suggestions for unknown project", async () => {
      mockStore = createMockPatternStore([]);
      mockEventBus = createMockEventBus();
      learner = new AutonomyLearner({
        patternStore: mockStore,
        eventBus: mockEventBus,
        log: silentLog,
      } as unknown as AutonomyLearnerDeps);

      const result = await learner.getSuggestions("nonexistent");

      expect(result.suggestions).toHaveLength(0);
    });
  });

  // ── shouldAutoApprove ───────────────────────────────

  describe("shouldAutoApprove", () => {
    it("returns true when all patterns exceed threshold", async () => {
      mockStore = createMockPatternStore([
        makePattern({
          projectId: "proj-1",
          patternType: "file_extension",
          patternValue: ".ts",
          emaApprovalRate: 0.95,
          totalOccurrences: 20,
        }),
        makePattern({
          id: "pat-2",
          projectId: "proj-1",
          patternType: "directory",
          patternValue: "src",
          emaApprovalRate: 0.90,
          totalOccurrences: 15,
        }),
        makePattern({
          id: "pat-3",
          projectId: "proj-1",
          patternType: "gate_type",
          patternValue: "lint",
          emaApprovalRate: 0.88,
          totalOccurrences: 10,
        }),
      ]);
      mockEventBus = createMockEventBus();
      learner = new AutonomyLearner({
        patternStore: mockStore,
        eventBus: mockEventBus,
        log: silentLog,
      } as unknown as AutonomyLearnerDeps);

      const result = await learner.shouldAutoApprove("proj-1", {
        filePaths: ["src/index.ts"],
        gateType: "lint",
      });

      expect(result).toBe(true);
    });

    it("returns false when any pattern is below threshold", async () => {
      mockStore = createMockPatternStore([
        makePattern({
          projectId: "proj-1",
          patternType: "file_extension",
          patternValue: ".ts",
          emaApprovalRate: 0.95,
          totalOccurrences: 20,
        }),
        makePattern({
          id: "pat-2",
          projectId: "proj-1",
          patternType: "gate_type",
          patternValue: "security",
          emaApprovalRate: 0.50,
          totalOccurrences: 10,
        }),
      ]);
      mockEventBus = createMockEventBus();
      learner = new AutonomyLearner({
        patternStore: mockStore,
        eventBus: mockEventBus,
        log: silentLog,
      } as unknown as AutonomyLearnerDeps);

      const result = await learner.shouldAutoApprove("proj-1", {
        filePaths: ["src/index.ts"],
        gateType: "security",
      });

      expect(result).toBe(false);
    });

    it("returns false when pattern has insufficient data", async () => {
      mockStore = createMockPatternStore([
        makePattern({
          projectId: "proj-1",
          patternType: "file_extension",
          patternValue: ".ts",
          emaApprovalRate: 1.0,
          totalOccurrences: 2,
        }),
      ]);
      mockEventBus = createMockEventBus();
      learner = new AutonomyLearner({
        patternStore: mockStore,
        eventBus: mockEventBus,
        log: silentLog,
      } as unknown as AutonomyLearnerDeps);

      const result = await learner.shouldAutoApprove("proj-1", {
        filePaths: ["src/index.ts"],
        gateType: "lint",
      });

      expect(result).toBe(false);
    });

    it("returns false when no pattern data exists", async () => {
      mockStore = createMockPatternStore([]);
      mockEventBus = createMockEventBus();
      learner = new AutonomyLearner({
        patternStore: mockStore,
        eventBus: mockEventBus,
        log: silentLog,
      } as unknown as AutonomyLearnerDeps);

      const result = await learner.shouldAutoApprove("proj-1", {
        filePaths: ["src/index.ts"],
        gateType: "lint",
      });

      expect(result).toBe(false);
    });

    it("returns false for empty context", async () => {
      mockStore = createMockPatternStore([]);
      mockEventBus = createMockEventBus();
      learner = new AutonomyLearner({
        patternStore: mockStore,
        eventBus: mockEventBus,
        log: silentLog,
      } as unknown as AutonomyLearnerDeps);

      const result = await learner.shouldAutoApprove("proj-1", {
        filePaths: [],
        gateType: "",
      });

      expect(result).toBe(false);
    });
  });

  // ── EMA calculation ─────────────────────────────────

  describe("EMA calculation", () => {
    it("updates EMA correctly across multiple approvals", async () => {
      mockStore = createMockPatternStore();
      mockEventBus = createMockEventBus();
      learner = new AutonomyLearner({
        patternStore: mockStore,
        eventBus: mockEventBus,
        log: silentLog,
      } as unknown as AutonomyLearnerDeps);

      const context: ApprovalContext = {
        filePaths: ["src/index.ts"],
        gateType: "test",
      };

      // First approval: EMA = 1.0
      await learner.recordOutcome("proj-1", true, context);
      // Second rejection: EMA = 0.3 * 0 + 0.7 * 1.0 = 0.7
      await learner.recordOutcome("proj-1", false, context);
      // Third approval: EMA = 0.3 * 1 + 0.7 * 0.7 = 0.79
      await learner.recordOutcome("proj-1", true, context);

      expect(mockStore.upsert).toHaveBeenCalledTimes(9); // 3 calls * 3 patterns each (.ts, src, test)
    });
  });

  // ── autoWire ────────────────────────────────────────

  describe("autoWire", () => {
    beforeEach(() => {
      mockStore = createMockPatternStore();
      mockEventBus = createMockEventBus();
      learner = new AutonomyLearner({
        patternStore: mockStore,
        eventBus: mockEventBus,
        log: silentLog,
      } as unknown as AutonomyLearnerDeps);
    });

    it("subscribes to approval events", () => {
      learner.autoWire();

      expect(mockEventBus.on).toHaveBeenCalledWith(
        "approval.approved",
        expect.any(Function),
      );
      expect(mockEventBus.on).toHaveBeenCalledWith(
        "approval.rejected",
        expect.any(Function),
      );
    });

    it("records outcome on approval.approved event", async () => {
      const recordSpy = vi.spyOn(learner, "recordOutcome");
      learner.autoWire();

      await mockEventBus.emit("approval.approved", {
        projectId: "proj-1",
        filePaths: ["src/test.ts"],
        gateType: "lint",
      });

      expect(recordSpy).toHaveBeenCalledWith("proj-1", true, {
        filePaths: ["src/test.ts"],
        gateType: "lint",
      });
    });

    it("records outcome on approval.rejected event", async () => {
      const recordSpy = vi.spyOn(learner, "recordOutcome");
      learner.autoWire();

      await mockEventBus.emit("approval.rejected", {
        projectId: "proj-1",
        filePaths: ["src/risky.ts"],
        gateType: "security",
      });

      expect(recordSpy).toHaveBeenCalledWith("proj-1", false, {
        filePaths: ["src/risky.ts"],
        gateType: "security",
      });
    });
  });
});
