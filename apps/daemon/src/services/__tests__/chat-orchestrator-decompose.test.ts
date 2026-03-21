import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  createChatOrchestrator,
  type ChatOrchestratorDeps,
  type OrchestrateRequest,
} from "../chat-orchestrator.js";

// ── Helpers ────────────────────────────────────────────

function makeDecompositionPlan() {
  return {
    projectId: "proj-1",
    intent: "add authentication to the API",
    strategy: "auto",
    tasks: [
      {
        id: "t1",
        title: "Add auth middleware",
        description: "Create JWT auth middleware",
        priority: "high",
        acceptanceCriteria: "JWT tokens are validated",
        fileScope: ["src/middleware/"],
        dependsOn: [],
        parallelGroup: 1,
      },
      {
        id: "t2",
        title: "Add login endpoint",
        description: "Create POST /api/login",
        priority: "high",
        acceptanceCriteria: "Returns JWT on valid credentials",
        fileScope: ["src/routes/auth.ts"],
        dependsOn: ["t1"],
        parallelGroup: 2,
      },
    ],
    rationale: "Auth middleware is needed before routes can use it",
    estimatedComplexity: "moderate",
    warnings: [],
  };
}

function makeMaterializationResult() {
  return {
    groupId: "group-123",
    tasks: [
      { id: "db-t1", title: "Add auth middleware", localId: "t1" },
      { id: "db-t2", title: "Add login endpoint", localId: "t2" },
    ],
    dependenciesCreated: 1,
    decisionId: "decision-1",
  };
}

function makeDeps(overrides?: Partial<ChatOrchestratorDeps>): ChatOrchestratorDeps {
  return {
    projectStore: {
      list: vi.fn().mockResolvedValue([]),
    },
    taskStore: {
      list: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockResolvedValue({ id: "task-1", title: "Test task" }),
    },
    agentSessionStore: {
      list: vi.fn().mockResolvedValue([]),
    },
    eventBus: {
      emit: vi.fn(),
    },
    ...overrides,
  };
}

function makeRequest(overrides?: Partial<OrchestrateRequest>): OrchestrateRequest {
  return {
    message: "hello",
    ...overrides,
  };
}

// ── Tests ──────────────────────────────────────────────

describe("ChatOrchestrator with TaskDecomposer", () => {
  let deps: ChatOrchestratorDeps;

  beforeEach(() => {
    deps = makeDeps();
  });

  it("decomposes intent and creates tasks when decomposer is available", async () => {
    const plan = makeDecompositionPlan();
    const materialized = makeMaterializationResult();

    deps = makeDeps({
      taskDecomposer: {
        startDecompose: vi.fn().mockResolvedValue({
          planId: "plan-1",
          projectId: "proj-1",
          intent: "add authentication to the API",
          done: Promise.resolve(plan),
        }),
        approve: vi.fn().mockResolvedValue(materialized),
      },
    });

    const orchestrator = createChatOrchestrator(deps);

    // Step 1: user sends an execute intent with projectId
    const proposal = await orchestrator.orchestrate(
      makeRequest({
        message: "add authentication to the API",
        projectId: "proj-1",
      }),
    );

    expect(proposal.message).toContain("Shall I proceed");

    // Step 2: user approves
    const result = await orchestrator.orchestrate(
      makeRequest({ message: "yes", projectId: "proj-1" }),
    );

    expect(result.message).toContain("2 tasks");
    expect(result.message).toContain("moderate complexity");
    expect(result.message).toContain("Add auth middleware");
    expect(result.message).toContain("Add login endpoint");
    expect(result.message).toContain("group-123");
    expect(result.actions[0]?.type).toBe("decomposition_complete");
    expect(result.actions[0]?.payload).toHaveProperty("groupId", "group-123");
  });

  it("calls startDecompose with correct parameters", async () => {
    const startDecompose = vi.fn().mockResolvedValue({
      planId: "plan-1",
      projectId: "proj-1",
      intent: "fix login bug",
      done: Promise.resolve(makeDecompositionPlan()),
    });

    deps = makeDeps({
      taskDecomposer: {
        startDecompose,
        approve: vi.fn().mockResolvedValue(makeMaterializationResult()),
      },
    });

    const orchestrator = createChatOrchestrator(deps);

    await orchestrator.orchestrate(
      makeRequest({ message: "fix login bug", projectId: "proj-1" }),
    );
    await orchestrator.orchestrate(
      makeRequest({ message: "yes", projectId: "proj-1" }),
    );

    expect(startDecompose).toHaveBeenCalledWith({
      projectId: "proj-1",
      intent: "fix login bug",
      strategy: "auto",
    });
  });

  it("falls back to event emission when no projectId", async () => {
    deps = makeDeps({
      taskDecomposer: {
        startDecompose: vi.fn(),
        approve: vi.fn(),
      },
    });

    const orchestrator = createChatOrchestrator(deps);

    // No projectId -> should fall back to original behavior
    await orchestrator.orchestrate(
      makeRequest({ message: "add something" }),
    );
    const result = await orchestrator.orchestrate(
      makeRequest({ message: "yes" }),
    );

    expect(result.message).toContain("Executing");
    expect(deps.eventBus.emit).toHaveBeenCalledWith(
      "chat:execute",
      expect.anything(),
    );
    // Decomposer should NOT have been called
    expect(deps.taskDecomposer!.startDecompose).not.toHaveBeenCalled();
  });

  it("falls back to event emission when no decomposer", async () => {
    deps = makeDeps(); // No taskDecomposer

    const orchestrator = createChatOrchestrator(deps);

    await orchestrator.orchestrate(
      makeRequest({
        message: "add authentication",
        projectId: "proj-1",
      }),
    );
    const result = await orchestrator.orchestrate(
      makeRequest({ message: "yes", projectId: "proj-1" }),
    );

    expect(result.message).toContain("Executing");
    expect(deps.eventBus.emit).toHaveBeenCalledWith(
      "chat:execute",
      expect.anything(),
    );
  });

  it("handles decomposition failure gracefully", async () => {
    deps = makeDeps({
      taskDecomposer: {
        startDecompose: vi.fn().mockRejectedValue(
          new Error("Project not found"),
        ),
        approve: vi.fn(),
      },
    });

    const orchestrator = createChatOrchestrator(deps);

    await orchestrator.orchestrate(
      makeRequest({
        message: "add auth",
        projectId: "proj-1",
      }),
    );

    const result = await orchestrator.orchestrate(
      makeRequest({ message: "yes", projectId: "proj-1" }),
    );

    expect(result.message).toContain("Failed to decompose");
    expect(result.message).toContain("Project not found");
    expect(result.suggestions).toContain("Try again");
  });

  it("handles approval failure gracefully", async () => {
    const plan = makeDecompositionPlan();

    deps = makeDeps({
      taskDecomposer: {
        startDecompose: vi.fn().mockResolvedValue({
          planId: "plan-1",
          projectId: "proj-1",
          intent: "add auth",
          done: Promise.resolve(plan),
        }),
        approve: vi.fn().mockRejectedValue(
          new Error("DB constraint violation"),
        ),
      },
    });

    const orchestrator = createChatOrchestrator(deps);

    await orchestrator.orchestrate(
      makeRequest({
        message: "add auth",
        projectId: "proj-1",
      }),
    );

    const result = await orchestrator.orchestrate(
      makeRequest({ message: "yes", projectId: "proj-1" }),
    );

    expect(result.message).toContain("Failed to decompose");
    expect(result.message).toContain("DB constraint violation");
  });

  it("kicks off task execution when executor is provided", async () => {
    const plan = makeDecompositionPlan();
    const materialized = makeMaterializationResult();
    const executeGroup = vi.fn().mockResolvedValue([]);

    deps = makeDeps({
      taskDecomposer: {
        startDecompose: vi.fn().mockResolvedValue({
          planId: "plan-1",
          projectId: "proj-1",
          intent: "add auth",
          done: Promise.resolve(plan),
        }),
        approve: vi.fn().mockResolvedValue(materialized),
      },
      taskExecutor: {
        executeGroup,
      },
    });

    const orchestrator = createChatOrchestrator(deps);

    await orchestrator.orchestrate(
      makeRequest({
        message: "add auth",
        projectId: "proj-1",
      }),
    );

    const result = await orchestrator.orchestrate(
      makeRequest({ message: "yes", projectId: "proj-1" }),
    );

    expect(result.message).toContain("execution started");
    // executeGroup is called fire-and-forget, so give it a tick
    await new Promise((r) => setTimeout(r, 10));
    expect(executeGroup).toHaveBeenCalledWith("group-123");
  });

  it("includes warnings in response when plan has warnings", async () => {
    const plan = {
      ...makeDecompositionPlan(),
      warnings: ["File scope overlap detected", "High task count"],
    };

    deps = makeDeps({
      taskDecomposer: {
        startDecompose: vi.fn().mockResolvedValue({
          planId: "plan-1",
          projectId: "proj-1",
          intent: "add auth",
          done: Promise.resolve(plan),
        }),
        approve: vi.fn().mockResolvedValue(makeMaterializationResult()),
      },
    });

    const orchestrator = createChatOrchestrator(deps);

    await orchestrator.orchestrate(
      makeRequest({
        message: "add auth",
        projectId: "proj-1",
      }),
    );

    const result = await orchestrator.orchestrate(
      makeRequest({ message: "yes", projectId: "proj-1" }),
    );

    expect(result.message).toContain("Warnings");
    expect(result.message).toContain("File scope overlap detected");
    expect(result.message).toContain("High task count");
  });

  it("emits lifecycle events during decomposition", async () => {
    const plan = makeDecompositionPlan();
    const materialized = makeMaterializationResult();

    deps = makeDeps({
      taskDecomposer: {
        startDecompose: vi.fn().mockResolvedValue({
          planId: "plan-1",
          projectId: "proj-1",
          intent: "add auth",
          done: Promise.resolve(plan),
        }),
        approve: vi.fn().mockResolvedValue(materialized),
      },
    });

    const orchestrator = createChatOrchestrator(deps);

    await orchestrator.orchestrate(
      makeRequest({
        message: "add auth",
        projectId: "proj-1",
      }),
    );

    await orchestrator.orchestrate(
      makeRequest({ message: "yes", projectId: "proj-1" }),
    );

    const emitCalls = (deps.eventBus.emit as ReturnType<typeof vi.fn>).mock.calls;
    const eventNames = emitCalls.map((c: unknown[]) => c[0]);

    expect(eventNames).toContain("chat:decomposing");
    expect(eventNames).toContain("chat:tasks_created");
  });
});
