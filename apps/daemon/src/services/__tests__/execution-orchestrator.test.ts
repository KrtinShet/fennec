import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { ExecutionOrchestrator, type ExecutionRequest, type RoleDispatcher } from "../execution-orchestrator.js";
import { SessionManager } from "../session-manager.js";
import { VerificationGate, type VerificationResult } from "../verification-gate.js";
import { BudgetManager } from "../budget-manager.js";
import { StuckDetector } from "../stuck-detector.js";
import { AttentionService } from "../attention-service.js";
import { TimelineService } from "../timeline-service.js";

// ── Mock VerificationGate ─────────────────────────────

vi.mock("node:child_process", () => ({
  execFile: vi.fn(),
}));

// ── Helpers ────────────────────────────────────────────

function makeRequest(overrides?: Partial<ExecutionRequest>): ExecutionRequest {
  return {
    taskId: "task-1",
    projectId: "proj-1",
    projectPath: "/tmp/project",
    title: "Fix a typo in readme",
    description: "Simple change",
    tags: [],
    affectedPackages: ["@fennec/core"],
    ...overrides,
  };
}

function makePassingVerification(): VerificationResult {
  return {
    passed: true,
    checks: [
      { name: "build", passed: true, output: "ok", duration: 100, autoFixable: false, autoFixed: false },
      { name: "test", passed: true, output: "ok", duration: 200, autoFixable: false, autoFixed: false },
      { name: "lint", passed: true, output: "ok", duration: 50, autoFixable: true, autoFixed: false },
      { name: "typecheck", passed: true, output: "ok", duration: 80, autoFixable: false, autoFixed: false },
    ],
    autoFixAttempts: 0,
    duration: 430,
  };
}

function makeFailingVerification(): VerificationResult {
  return {
    passed: false,
    checks: [
      { name: "build", passed: false, output: "type error on line 42", duration: 100, autoFixable: false, autoFixed: false },
      { name: "lint", passed: true, output: "ok", duration: 50, autoFixable: true, autoFixed: false },
      { name: "typecheck", passed: false, output: "TS2322", duration: 80, autoFixable: false, autoFixed: false },
    ],
    autoFixAttempts: 0,
    duration: 230,
  };
}

function makeSuccessDispatcher(): RoleDispatcher {
  return vi.fn().mockResolvedValue({
    tokensUsed: 1000,
    cost: 0.01,
    output: "Role completed",
  });
}

interface TestDeps {
  sessionManager: SessionManager;
  verificationGate: VerificationGate;
  budgetManager: BudgetManager;
  stuckDetector: StuckDetector;
  attentionService: AttentionService;
  timelineService: TimelineService;
  dispatcher: RoleDispatcher;
}

function makeDeps(overrides?: Partial<TestDeps>): TestDeps {
  return {
    sessionManager: new SessionManager(),
    verificationGate: new VerificationGate({ maxAutoFixRetries: 0 }),
    budgetManager: new BudgetManager(),
    stuckDetector: new StuckDetector(),
    attentionService: new AttentionService(),
    timelineService: new TimelineService(),
    dispatcher: makeSuccessDispatcher(),
    ...overrides,
  };
}

// ── Tests ──────────────────────────────────────────────

describe("ExecutionOrchestrator", () => {
  let orchestrator: ExecutionOrchestrator;
  let deps: TestDeps;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    orchestrator?.dispose();
    deps?.sessionManager.dispose();
    deps?.budgetManager.dispose();
    deps?.stuckDetector.dispose();
    vi.useRealTimers();
  });

  // ── Classification ────────────────────────────────

  describe("task classification", () => {
    it("classifies a simple task as trivial/simple and uses a short role sequence", async () => {
      deps = makeDeps();
      // Mock verification to pass
      vi.spyOn(deps.verificationGate, "verify").mockResolvedValue(makePassingVerification());

      orchestrator = new ExecutionOrchestrator(deps);

      const handler = vi.fn();
      orchestrator.on("execution:classified", handler);

      const result = await orchestrator.execute(makeRequest({ title: "Fix typo" }));

      expect(handler).toHaveBeenCalledOnce();
      const classification = handler.mock.calls[0]?.[0]?.classification;
      expect(classification).toBeDefined();
      expect(["trivial", "simple"]).toContain(classification.complexity);

      // Trivial: worker, verifier. Simple: scout, worker, verifier.
      expect(result.roles.length).toBeGreaterThanOrEqual(2);
      expect(result.roles.length).toBeLessThanOrEqual(3);
    });

    it("classifies a complex task with more roles", async () => {
      deps = makeDeps();
      vi.spyOn(deps.verificationGate, "verify").mockResolvedValue(makePassingVerification());

      orchestrator = new ExecutionOrchestrator(deps);

      const handler = vi.fn();
      orchestrator.on("execution:classified", handler);

      const result = await orchestrator.execute(
        makeRequest({
          title: "Redesign authentication and database schema migration",
          description: "Major security overhaul with new OAuth integration and API changes requiring database schema modifications",
          tags: ["complex"],
        }),
      );

      const classification = handler.mock.calls[0]?.[0]?.classification;
      expect(classification).toBeDefined();
      expect(["complex", "epic"]).toContain(classification.complexity);

      // Complex tasks have more roles
      expect(result.roles.length).toBeGreaterThanOrEqual(4);
    });
  });

  // ── Role sequence execution ─────────────────────

  describe("role sequence execution", () => {
    it("executes all roles in sequence and returns completed", async () => {
      deps = makeDeps();
      vi.spyOn(deps.verificationGate, "verify").mockResolvedValue(makePassingVerification());

      orchestrator = new ExecutionOrchestrator(deps);

      const result = await orchestrator.execute(makeRequest());

      expect(result.status).toBe("completed");
      expect(result.roles.length).toBeGreaterThanOrEqual(2);
      expect(result.roles.every((r) => r.status === "completed")).toBe(true);
    });

    it("emits execution:dispatch for each role", async () => {
      deps = makeDeps();
      vi.spyOn(deps.verificationGate, "verify").mockResolvedValue(makePassingVerification());

      orchestrator = new ExecutionOrchestrator(deps);

      const handler = vi.fn();
      orchestrator.on("execution:dispatch", handler);

      await orchestrator.execute(makeRequest());

      expect(handler.mock.calls.length).toBeGreaterThanOrEqual(2);
      for (const call of handler.mock.calls) {
        const event = call[0] as { role: string; sessionId: string };
        expect(event.role).toBeDefined();
        expect(event.sessionId).toBeDefined();
      }
    });

    it("emits execution:completed when done", async () => {
      deps = makeDeps();
      vi.spyOn(deps.verificationGate, "verify").mockResolvedValue(makePassingVerification());

      orchestrator = new ExecutionOrchestrator(deps);

      const handler = vi.fn();
      orchestrator.on("execution:completed", handler);

      await orchestrator.execute(makeRequest());

      expect(handler).toHaveBeenCalledOnce();
      const event = handler.mock.calls[0]?.[0];
      expect(event.status).toBe("completed");
      expect(event.taskId).toBe("task-1");
    });

    it("accumulates total cost from all roles", async () => {
      const dispatcher = vi.fn()
        .mockResolvedValueOnce({ tokensUsed: 1000, cost: 0.01, output: "scout done" })
        .mockResolvedValueOnce({ tokensUsed: 5000, cost: 0.05, output: "worker done" })
        .mockResolvedValueOnce({ tokensUsed: 2000, cost: 0.02, output: "verifier done" });

      deps = makeDeps({ dispatcher });
      vi.spyOn(deps.verificationGate, "verify").mockResolvedValue(makePassingVerification());

      orchestrator = new ExecutionOrchestrator(deps);

      const result = await orchestrator.execute(makeRequest());

      expect(result.totalCost).toBeGreaterThan(0);
      expect(result.totalDuration).toBeGreaterThanOrEqual(0);
    });
  });

  // ── Budget enforcement ──────────────────────────

  describe("budget enforcement", () => {
    it("blocks execution when budget is halted", async () => {
      deps = makeDeps();
      deps.budgetManager.setBudget({
        projectId: "proj-1",
        ceilingDollars: 1.0,
        enforcement: "halt",
        alertThresholds: [0.5, 0.9],
      });
      // Push past ceiling
      deps.budgetManager.recordCost({
        taskId: "old-task",
        sessionId: "old-session",
        projectId: "proj-1",
        model: "standard",
        promptTokens: 0,
        completionTokens: 0,
        cost: 2.0,
        timestamp: new Date(),
      });

      orchestrator = new ExecutionOrchestrator(deps);

      const result = await orchestrator.execute(makeRequest());

      expect(result.status).toBe("failed");
      expect(result.error).toContain("Budget");
      expect(result.roles).toHaveLength(0);
    });

    it("allows execution when budget is sufficient", async () => {
      deps = makeDeps();
      deps.budgetManager.setBudget({
        projectId: "proj-1",
        ceilingDollars: 100.0,
        enforcement: "halt",
        alertThresholds: [0.5, 0.9],
      });

      vi.spyOn(deps.verificationGate, "verify").mockResolvedValue(makePassingVerification());

      orchestrator = new ExecutionOrchestrator(deps);

      const result = await orchestrator.execute(makeRequest());

      expect(result.status).toBe("completed");
    });
  });

  // ── Verification + fixer ────────────────────────

  describe("verification and fixer", () => {
    it("runs verification after worker role", async () => {
      deps = makeDeps();
      const verifySpy = vi.spyOn(deps.verificationGate, "verify").mockResolvedValue(makePassingVerification());

      orchestrator = new ExecutionOrchestrator(deps);

      const result = await orchestrator.execute(makeRequest());

      expect(verifySpy).toHaveBeenCalled();
      expect(result.verification).toBeDefined();
      expect(result.verification!.passed).toBe(true);
    });

    it("dispatches fixer role when verification fails and re-verifies", async () => {
      deps = makeDeps();
      const verifySpy = vi.spyOn(deps.verificationGate, "verify")
        .mockResolvedValueOnce(makeFailingVerification())   // First verify fails
        .mockResolvedValueOnce(makePassingVerification());   // After fixer, passes

      orchestrator = new ExecutionOrchestrator({ ...deps, maxFixerAttempts: 2 });

      const result = await orchestrator.execute(makeRequest());

      // Should have called verify at least twice (initial + post-fixer)
      expect(verifySpy).toHaveBeenCalledTimes(2);

      // Should have a fixer role in the results
      const fixerRoles = result.roles.filter((r) => r.role === "fixer");
      expect(fixerRoles.length).toBeGreaterThanOrEqual(1);

      // Final result should be completed since re-verify passed
      expect(result.status).toBe("completed");
    });

    it("fails after exhausting fixer attempts", async () => {
      deps = makeDeps();
      vi.spyOn(deps.verificationGate, "verify").mockResolvedValue(makeFailingVerification());

      orchestrator = new ExecutionOrchestrator({ ...deps, maxFixerAttempts: 1 });

      const result = await orchestrator.execute(makeRequest());

      expect(result.status).toBe("failed");
      expect(result.error).toContain("Verification failed");
      expect(result.error).toContain("fixer");
    });
  });

  // ── Role dispatch failure ───────────────────────

  describe("role dispatch failure", () => {
    it("fails execution when a role dispatch throws", async () => {
      const failingDispatcher = vi.fn()
        .mockRejectedValue(new Error("Agent crashed"));

      deps = makeDeps({ dispatcher: failingDispatcher });
      vi.spyOn(deps.verificationGate, "verify").mockResolvedValue(makePassingVerification());

      orchestrator = new ExecutionOrchestrator(deps);

      const result = await orchestrator.execute(makeRequest());

      expect(result.status).toBe("failed");
      expect(result.roles.some((r) => r.status === "failed")).toBe(true);
    });
  });

  // ── State queries ───────────────────────────────

  describe("state queries", () => {
    it("getByTaskId returns execution state", async () => {
      deps = makeDeps();
      vi.spyOn(deps.verificationGate, "verify").mockResolvedValue(makePassingVerification());

      orchestrator = new ExecutionOrchestrator(deps);

      await orchestrator.execute(makeRequest());

      const state = orchestrator.getByTaskId("task-1");
      expect(state).toBeDefined();
      expect(state!.request.taskId).toBe("task-1");
      expect(state!.status).toBe("completed");
    });

    it("getByTaskId returns undefined for unknown task", () => {
      deps = makeDeps();
      orchestrator = new ExecutionOrchestrator(deps);

      expect(orchestrator.getByTaskId("nonexistent")).toBeUndefined();
    });

    it("getActive returns only running executions", async () => {
      deps = makeDeps();
      vi.spyOn(deps.verificationGate, "verify").mockResolvedValue(makePassingVerification());

      orchestrator = new ExecutionOrchestrator(deps);

      // After completion, no active executions
      await orchestrator.execute(makeRequest());
      expect(orchestrator.getActive()).toHaveLength(0);
    });
  });

  // ── Cancellation ────────────────────────────────

  describe("cancellation", () => {
    it("cancel returns false for unknown tasks", () => {
      deps = makeDeps();
      orchestrator = new ExecutionOrchestrator(deps);

      expect(orchestrator.cancel("nonexistent")).toBe(false);
    });

    it("cancel returns false for completed tasks", async () => {
      deps = makeDeps();
      vi.spyOn(deps.verificationGate, "verify").mockResolvedValue(makePassingVerification());

      orchestrator = new ExecutionOrchestrator(deps);

      await orchestrator.execute(makeRequest());

      expect(orchestrator.cancel("task-1")).toBe(false);
    });
  });

  // ── Attention + Timeline integration ────────────

  describe("attention and timeline integration", () => {
    it("updates attention state for each dispatched role", async () => {
      deps = makeDeps();
      vi.spyOn(deps.verificationGate, "verify").mockResolvedValue(makePassingVerification());

      const updateSpy = vi.spyOn(deps.attentionService, "updateState");

      orchestrator = new ExecutionOrchestrator(deps);

      await orchestrator.execute(makeRequest());

      // Each role dispatch updates attention at least twice (working + completed)
      expect(updateSpy).toHaveBeenCalled();
      const calls = updateSpy.mock.calls;
      // Should have working and completed states
      const states = calls.map((c) => (c[1] as { state?: string }).state);
      expect(states).toContain("working");
      expect(states).toContain("completed");
    });

    it("records timeline events for each session", async () => {
      deps = makeDeps();
      vi.spyOn(deps.verificationGate, "verify").mockResolvedValue(makePassingVerification());

      const recordSpy = vi.spyOn(deps.timelineService, "recordEvent");

      orchestrator = new ExecutionOrchestrator(deps);

      await orchestrator.execute(makeRequest());

      // Each role gets session_start and session_end
      expect(recordSpy).toHaveBeenCalled();
      const kinds = recordSpy.mock.calls.map(
        (c) => (c[0] as { kind: string }).kind,
      );
      expect(kinds).toContain("session_start");
      expect(kinds).toContain("session_end");
    });
  });

  // ── Dispose ─────────────────────────────────────

  describe("dispose", () => {
    it("clears all state", async () => {
      deps = makeDeps();
      vi.spyOn(deps.verificationGate, "verify").mockResolvedValue(makePassingVerification());

      orchestrator = new ExecutionOrchestrator(deps);

      await orchestrator.execute(makeRequest());

      orchestrator.dispose();

      expect(orchestrator.getByTaskId("task-1")).toBeUndefined();
      expect(orchestrator.getActive()).toHaveLength(0);
    });
  });

  // ── Budget model tier override ──────────────────

  describe("budget model tier override", () => {
    it("uses budget-downgraded model tier when pressure is high", async () => {
      deps = makeDeps();
      deps.budgetManager.setBudget({
        projectId: "proj-1",
        ceilingDollars: 10.0,
        enforcement: "warn",
        alertThresholds: [0.5, 0.9],
      });
      // Record enough cost to trigger light tier override (pressure > 0.9)
      deps.budgetManager.recordCost({
        taskId: "old",
        sessionId: "old",
        projectId: "proj-1",
        model: "standard",
        promptTokens: 0,
        completionTokens: 0,
        cost: 9.5,
        timestamp: new Date(),
      });

      vi.spyOn(deps.verificationGate, "verify").mockResolvedValue(makePassingVerification());

      orchestrator = new ExecutionOrchestrator(deps);

      const result = await orchestrator.execute(makeRequest());

      // All roles should have been overridden to "light" tier
      for (const role of result.roles) {
        expect(role.modelTier).toBe("light");
      }
    });
  });
});
