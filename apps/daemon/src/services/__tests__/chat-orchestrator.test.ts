import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  createChatOrchestrator,
  type ChatOrchestratorDeps,
  type IntentType,
  type OrchestrateRequest,
} from "../chat-orchestrator.js";

// ── Helpers ────────────────────────────────────────────

function makeDeps(overrides?: Partial<ChatOrchestratorDeps>): ChatOrchestratorDeps {
  return {
    projectStore: {
      list: vi.fn<[], Promise<Array<{ id: string; name: string; description?: string; repoPath: string }>>>().mockResolvedValue([]),
    },
    taskStore: {
      list: vi.fn<[{ projectId?: string }?], Promise<unknown[]>>().mockResolvedValue([]),
      create: vi.fn<[unknown], Promise<unknown>>().mockResolvedValue({ id: "task-1", title: "Test task" }),
    },
    agentSessionStore: {
      list: vi.fn<[Record<string, unknown>?], Promise<unknown[]>>().mockResolvedValue([]),
    },
    eventBus: {
      emit: vi.fn<[string, unknown], void>(),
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

describe("ChatOrchestrator", () => {
  let deps: ChatOrchestratorDeps;

  beforeEach(() => {
    deps = makeDeps();
  });

  // ── Intent classification ──────────────────────────

  describe("classifyIntent", () => {
    it.each<[string, IntentType]>([
      // approve_action
      ["yes", "approve_action"],
      ["Yeah", "approve_action"],
      ["confirm", "approve_action"],
      ["go ahead", "approve_action"],
      ["do it", "approve_action"],
      ["proceed", "approve_action"],
      ["sure", "approve_action"],
      ["approve that please", "approve_action"],

      // reject_action
      ["no", "reject_action"],
      ["nope", "reject_action"],
      ["cancel", "reject_action"],
      ["reject", "reject_action"],
      ["abort", "reject_action"],
      ["nevermind", "reject_action"],

      // help_request
      ["help", "help_request"],
      ["?", "help_request"],
      ["what can you do", "help_request"],
      ["how do I create a task", "help_request"],

      // status_query
      ["status", "status_query"],
      ["give me an overview", "status_query"],
      ["what's the status", "status_query"],
      ["how are things doing", "status_query"],
      ["show me a summary", "status_query"],

      // project_query
      ["list projects", "project_query"],
      ["show projects", "project_query"],
      ["what projects do we have", "project_query"],
      ["project list", "project_query"],

      // task_query
      ["list tasks", "task_query"],
      ["show tasks", "task_query"],
      ["what tasks are open", "task_query"],
      ["what's remaining", "task_query"],
      ["how many tasks are left", "task_query"],

      // agent_query
      ["list agents", "agent_query"],
      ["show running agents", "agent_query"],
      ["who's working", "agent_query"],
      ["agent status", "agent_query"],

      // create_task
      ["create a task", "create_task"],
      ["add task", "create_task"],
      ["new task: implement auth", "create_task"],

      // project_management
      ["create a project", "project_management"],
      ["setup project", "project_management"],
      ["delete the project", "project_management"],

      // execute_intent
      ["add authentication to the API", "execute_intent"],
      ["fix the login bug", "execute_intent"],
      ["refactor the database layer", "execute_intent"],

      // general_question (no specific match other than the catch-all)
      ["42", "general_question"],
    ])('classifies "%s" as %s', (input, expectedType) => {
      const orchestrator = createChatOrchestrator(deps);
      const result = orchestrator.classifyIntent(input);
      expect(result.type).toBe(expectedType);
      expect(result.confidence).toBeGreaterThan(0);
      expect(result.raw).toBe(input);
    });
  });

  // ── Status query handler ───────────────────────────

  describe("status_query", () => {
    it("returns counts when projects and tasks exist", async () => {
      const projectList = vi.fn<[], Promise<Array<{ id: string; name: string; description?: string; repoPath: string }>>>().mockResolvedValue([
        { id: "p1", name: "Alpha", repoPath: "/alpha" },
        { id: "p2", name: "Beta", repoPath: "/beta" },
      ]);
      const taskList = vi.fn<[{ projectId?: string }?], Promise<unknown[]>>().mockResolvedValue([
        { id: "t1" },
        { id: "t2" },
        { id: "t3" },
      ]);

      deps = makeDeps({
        projectStore: { list: projectList },
        taskStore: { list: taskList, create: vi.fn<[unknown], Promise<unknown>>().mockResolvedValue({}) },
      });

      const orchestrator = createChatOrchestrator(deps);
      const res = await orchestrator.orchestrate(makeRequest({ message: "status" }));

      expect(res.message).toContain("2 projects");
      expect(res.message).toContain("3 tasks");
      expect(res.suggestions.length).toBeGreaterThan(0);
    });

    it("reports no projects when store is empty", async () => {
      const orchestrator = createChatOrchestrator(deps);
      const res = await orchestrator.orchestrate(makeRequest({ message: "give me a status" }));

      expect(res.message).toContain("No projects found");
    });

    it("scopes tasks by projectId when provided", async () => {
      const taskList = vi.fn<[{ projectId?: string }?], Promise<unknown[]>>().mockResolvedValue([]);
      deps = makeDeps({
        projectStore: {
          list: vi.fn<[], Promise<Array<{ id: string; name: string; description?: string; repoPath: string }>>>().mockResolvedValue([
            { id: "p1", name: "Alpha", repoPath: "/alpha" },
          ]),
        },
        taskStore: { list: taskList, create: vi.fn<[unknown], Promise<unknown>>().mockResolvedValue({}) },
      });

      const orchestrator = createChatOrchestrator(deps);
      await orchestrator.orchestrate(makeRequest({ message: "status", projectId: "p1" }));

      expect(taskList).toHaveBeenCalledWith({ projectId: "p1" });
    });
  });

  // ── Project query handler ──────────────────────────

  describe("project_query", () => {
    it("lists projects with details", async () => {
      deps = makeDeps({
        projectStore: {
          list: vi.fn<[], Promise<Array<{ id: string; name: string; description?: string; repoPath: string }>>>().mockResolvedValue([
            { id: "p1", name: "Alpha", description: "First project", repoPath: "/alpha" },
            { id: "p2", name: "Beta", repoPath: "/beta" },
          ]),
        },
      });

      const orchestrator = createChatOrchestrator(deps);
      const res = await orchestrator.orchestrate(makeRequest({ message: "list projects" }));

      expect(res.message).toContain("2 projects");
      expect(res.message).toContain("Alpha");
      expect(res.message).toContain("First project");
      expect(res.message).toContain("Beta");
      expect(res.actions).toHaveLength(2);
      expect(res.actions[0]!.type).toBe("view_project");
    });

    it("returns empty message when no projects", async () => {
      const orchestrator = createChatOrchestrator(deps);
      const res = await orchestrator.orchestrate(makeRequest({ message: "show projects" }));

      expect(res.message).toContain("No projects found");
      expect(res.actions).toHaveLength(0);
    });
  });

  // ── Task query handler ─────────────────────────────

  describe("task_query", () => {
    it("returns task count", async () => {
      deps = makeDeps({
        taskStore: {
          list: vi.fn<[{ projectId?: string }?], Promise<unknown[]>>().mockResolvedValue([{ id: "t1" }, { id: "t2" }]),
          create: vi.fn<[unknown], Promise<unknown>>().mockResolvedValue({}),
        },
      });

      const orchestrator = createChatOrchestrator(deps);
      const res = await orchestrator.orchestrate(makeRequest({ message: "show tasks" }));

      expect(res.message).toContain("2 tasks");
    });

    it("reports no tasks when empty", async () => {
      const orchestrator = createChatOrchestrator(deps);
      const res = await orchestrator.orchestrate(makeRequest({ message: "list tasks" }));

      expect(res.message).toContain("No tasks found");
    });
  });

  // ── Agent query handler ────────────────────────────

  describe("agent_query", () => {
    it("reports active sessions", async () => {
      deps = makeDeps({
        agentSessionStore: {
          list: vi.fn<[Record<string, unknown>?], Promise<unknown[]>>().mockResolvedValue([
            { id: "s1", state: "running" },
          ]),
        },
      });

      const orchestrator = createChatOrchestrator(deps);
      const res = await orchestrator.orchestrate(makeRequest({ message: "show agents" }));

      expect(res.message).toContain("1 agent session");
    });

    it("reports no sessions when empty", async () => {
      const orchestrator = createChatOrchestrator(deps);
      const res = await orchestrator.orchestrate(makeRequest({ message: "agent status" }));

      expect(res.message).toContain("No active agent sessions");
    });

    it("handles missing agent session store", async () => {
      deps = makeDeps({ agentSessionStore: undefined });

      const orchestrator = createChatOrchestrator(deps);
      const res = await orchestrator.orchestrate(makeRequest({ message: "list agents" }));

      expect(res.message).toContain("not available");
    });
  });

  // ── Execute intent + confirmation flow ─────────────

  describe("execute_intent + approve/reject", () => {
    it("proposes action and then executes on approval", async () => {
      const orchestrator = createChatOrchestrator(deps);

      // Step 1: user sends an execute intent
      const proposal = await orchestrator.orchestrate(
        makeRequest({ message: "add authentication to the API" }),
      );

      expect(proposal.message).toContain("Shall I proceed");
      expect(proposal.actions).toHaveLength(2);
      expect(proposal.suggestions).toContain("Yes");

      // Step 2: user approves
      const approval = await orchestrator.orchestrate(
        makeRequest({ message: "yes" }),
      );

      expect(approval.message).toContain("Executing");
      expect(deps.eventBus.emit).toHaveBeenCalledWith(
        "chat:execute",
        expect.objectContaining({ message: "add authentication to the API" }),
      );
    });

    it("cancels pending action on rejection", async () => {
      const orchestrator = createChatOrchestrator(deps);

      await orchestrator.orchestrate(
        makeRequest({ message: "fix the login bug" }),
      );

      const rejection = await orchestrator.orchestrate(
        makeRequest({ message: "no" }),
      );

      expect(rejection.message).toContain("Cancelled");
    });

    it("reports nothing pending when approving without prior action", async () => {
      const orchestrator = createChatOrchestrator(deps);

      const res = await orchestrator.orchestrate(
        makeRequest({ message: "yes" }),
      );

      expect(res.message).toContain("Nothing pending");
    });

    it("reports nothing pending when rejecting without prior action", async () => {
      const orchestrator = createChatOrchestrator(deps);

      const res = await orchestrator.orchestrate(
        makeRequest({ message: "no" }),
      );

      expect(res.message).toContain("Nothing pending");
    });
  });

  // ── Create task flow ───────────────────────────────

  describe("create_task", () => {
    it("proposes task creation and executes on approval", async () => {
      const orchestrator = createChatOrchestrator(deps);

      // Step 1: user wants to create a task
      const proposal = await orchestrator.orchestrate(
        makeRequest({ message: "create a task: implement login", projectId: "p1" }),
      );

      expect(proposal.message).toContain("implement login");
      expect(proposal.message).toContain("Confirm");

      // Step 2: user confirms
      const confirmation = await orchestrator.orchestrate(
        makeRequest({ message: "yes", projectId: "p1" }),
      );

      expect(confirmation.message).toContain("Task created");
      expect(deps.taskStore.create).toHaveBeenCalledWith({
        title: "implement login",
        projectId: "p1",
      });
      expect(deps.eventBus.emit).toHaveBeenCalledWith(
        "task:created",
        expect.objectContaining({ id: "task-1" }),
      );
    });
  });

  // ── Help handler ───────────────────────────────────

  describe("help_request", () => {
    it("returns help text with suggestions", () => {
      const orchestrator = createChatOrchestrator(deps);
      // Synchronous call still works since handleHelp doesn't await
      const promise = orchestrator.orchestrate(makeRequest({ message: "help" }));

      return promise.then((res) => {
        expect(res.message).toContain("what I can help with");
        expect(res.message).toContain("Status");
        expect(res.message).toContain("Tasks");
        expect(res.suggestions.length).toBeGreaterThan(0);
      });
    });
  });

  // ── Project management handler ─────────────────────

  describe("project_management", () => {
    it("acknowledges project management request", async () => {
      const orchestrator = createChatOrchestrator(deps);
      const res = await orchestrator.orchestrate(
        makeRequest({ message: "create a project" }),
      );

      expect(res.message).toContain("Project management");
    });
  });

  // ── General question handler ───────────────────────

  describe("general_question", () => {
    it("returns fallback response", async () => {
      const orchestrator = createChatOrchestrator(deps);
      const res = await orchestrator.orchestrate(
        makeRequest({ message: "42" }),
      );

      expect(res.message).toContain("not sure");
      expect(res.suggestions).toContain("Help");
    });
  });
});
