import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  createChatOrchestrator,
  type ChatOrchestratorDeps,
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

describe("ChatOrchestrator Phase 6 — Autonomy Suggestions", () => {
  let deps: ChatOrchestratorDeps;

  beforeEach(() => {
    deps = makeDeps();
  });

  describe("autonomy_config intent", () => {
    it("classifies auto-approve messages as autonomy_config", () => {
      const orchestrator = createChatOrchestrator(deps);
      const result = orchestrator.classifyIntent("auto-approve test changes");
      expect(result.type).toBe("autonomy_config");
    });

    it("classifies require approval messages as autonomy_config", () => {
      const orchestrator = createChatOrchestrator(deps);
      const result = orchestrator.classifyIntent("require approval for auth changes");
      expect(result.type).toBe("autonomy_config");
    });

    it("classifies show auto-approve as autonomy_config", () => {
      const orchestrator = createChatOrchestrator(deps);
      const result = orchestrator.classifyIntent("show me what I can auto-approve");
      expect(result.type).toBe("autonomy_config");
    });

    it("classifies autonomy settings as autonomy_config", () => {
      const orchestrator = createChatOrchestrator(deps);
      const result = orchestrator.classifyIntent("autonomy settings");
      expect(result.type).toBe("autonomy_config");
    });
  });

  describe("autonomy_config handler", () => {
    it("returns unavailable when no autonomy learner", async () => {
      const orchestrator = createChatOrchestrator(deps);
      const res = await orchestrator.orchestrate(
        makeRequest({ message: "auto-approve test changes" }),
      );

      expect(res.message).toContain("not available");
    });

    it("shows current settings with auto-approve suggestions", async () => {
      deps = makeDeps({
        autonomyLearner: {
          getSuggestions: vi.fn().mockResolvedValue({
            projectId: "p1",
            suggestions: [
              {
                patternType: "file_extension",
                patternValue: ".ts",
                action: "auto_approve",
                emaApprovalRate: 0.95,
                totalOccurrences: 20,
              },
              {
                patternType: "directory",
                patternValue: "src/tests",
                action: "needs_more_data",
                emaApprovalRate: 0.8,
                totalOccurrences: 3,
              },
            ],
          }),
        },
      });

      const orchestrator = createChatOrchestrator(deps);
      const res = await orchestrator.orchestrate(
        makeRequest({ message: "show auto-approve settings", projectId: "p1" }),
      );

      expect(res.message).toContain("Auto-approvable");
      expect(res.message).toContain(".ts");
      expect(res.message).toContain("95%");
      expect(res.message).toContain("Needs more data");
      expect(res.message).toContain("src/tests");
    });

    it("shows empty message when no patterns learned", async () => {
      deps = makeDeps({
        autonomyLearner: {
          getSuggestions: vi.fn().mockResolvedValue({
            projectId: "p1",
            suggestions: [],
          }),
        },
      });

      const orchestrator = createChatOrchestrator(deps);
      const res = await orchestrator.orchestrate(
        makeRequest({ message: "show auto-approve settings", projectId: "p1" }),
      );

      expect(res.message).toContain("No autonomy patterns learned");
    });

    it("emits autonomy config event for non-show requests", async () => {
      deps = makeDeps({
        autonomyLearner: {
          getSuggestions: vi.fn().mockResolvedValue({
            projectId: "p1",
            suggestions: [],
          }),
        },
      });

      const orchestrator = createChatOrchestrator(deps);
      await orchestrator.orchestrate(
        makeRequest({ message: "auto-approve test changes", projectId: "p1" }),
      );

      expect(deps.eventBus.emit).toHaveBeenCalledWith(
        "autonomy:config_requested",
        expect.objectContaining({ projectId: "p1" }),
      );
    });
  });

  describe("autonomy suggestions after approval", () => {
    it("appends autonomy suggestion after approving an action", async () => {
      deps = makeDeps({
        autonomyLearner: {
          getSuggestions: vi.fn().mockResolvedValue({
            projectId: "p1",
            suggestions: [
              {
                patternType: "file_extension",
                patternValue: ".ts",
                action: "auto_approve",
                emaApprovalRate: 0.92,
                totalOccurrences: 15,
              },
            ],
          }),
        },
      });

      const orchestrator = createChatOrchestrator(deps);

      // Set up a pending action
      await orchestrator.orchestrate(
        makeRequest({ message: "fix the bug", projectId: "p1" }),
      );

      // Approve it
      const res = await orchestrator.orchestrate(
        makeRequest({ message: "yes", projectId: "p1" }),
      );

      expect(res.message).toContain("auto-approve");
      expect(res.message).toContain(".ts files");
      expect(res.suggestions).toContain("Yes, auto-approve");
      expect(res.suggestions).toContain("No thanks");
    });
  });
});

describe("ChatOrchestrator Phase 6 — LLM Classifier Integration", () => {
  it("uses LLM classifier when available and it returns a result", async () => {
    const llmClassifier = {
      classify: vi.fn().mockResolvedValue({
        type: "status_query",
        confidence: 0.95,
        raw: "how are we doing today",
      }),
      _buildSystemPrompt: vi.fn(),
      _parseResponse: vi.fn(),
    };

    const deps = makeDeps({ llmClassifier });
    const orchestrator = createChatOrchestrator(deps);

    const res = await orchestrator.orchestrate(
      makeRequest({ message: "how are we doing today" }),
    );

    // The LLM classified it as status_query, so we should get a status response
    expect(llmClassifier.classify).toHaveBeenCalled();
    // The status handler was called (even though no projects exist)
    expect(res.message).toContain("No projects found");
  });

  it("falls back to regex when LLM returns null", async () => {
    const llmClassifier = {
      classify: vi.fn().mockResolvedValue(null),
      _buildSystemPrompt: vi.fn(),
      _parseResponse: vi.fn(),
    };

    const deps = makeDeps({ llmClassifier });
    const orchestrator = createChatOrchestrator(deps);

    const res = await orchestrator.orchestrate(
      makeRequest({ message: "status" }),
    );

    // Regex catches "status" as status_query
    expect(res.message).toContain("No projects found");
  });

  it("falls back to regex when LLM throws", async () => {
    const llmClassifier = {
      classify: vi.fn().mockRejectedValue(new Error("API down")),
      _buildSystemPrompt: vi.fn(),
      _parseResponse: vi.fn(),
    };

    const deps = makeDeps({ llmClassifier });
    const orchestrator = createChatOrchestrator(deps);

    const res = await orchestrator.orchestrate(
      makeRequest({ message: "status" }),
    );

    expect(res.message).toContain("No projects found");
  });
});

describe("ChatOrchestrator Phase 6 — Enhanced Chat", () => {
  it("includes cost estimate in execute intent response", async () => {
    const costAnalyzer = {
      estimateCost: vi.fn().mockResolvedValue({
        estimatedCost: 0.0523,
        confidence: "medium",
        basedOn: 12,
        breakdown: { minCost: 0.01, maxCost: 0.1, avgCost: 0.0523 },
      }),
      getBreakdown: vi.fn(),
      getSuggestions: vi.fn(),
    };

    const deps = makeDeps({ costAnalyzer });
    const orchestrator = createChatOrchestrator(deps);

    const res = await orchestrator.orchestrate(
      makeRequest({ message: "add authentication", projectId: "p1" }),
    );

    expect(res.message).toContain("Estimated cost");
    expect(res.message).toContain("0.0523");
    expect(res.message).toContain("medium confidence");
    expect(res.message).toContain("12 past sessions");
  });

  it("includes skill recommendation in execute intent response", async () => {
    const skillRecommender = {
      recommend: vi.fn().mockResolvedValue([
        {
          skillId: "skill-1",
          skillName: "auth-implementation",
          relevance: 0.85,
          reason: "Skill name matches task keywords",
        },
      ]),
      extractFromReplay: vi.fn(),
    };

    const deps = makeDeps({ skillRecommender });
    const orchestrator = createChatOrchestrator(deps);

    const res = await orchestrator.orchestrate(
      makeRequest({ message: "add authentication" }),
    );

    expect(res.message).toContain("I know a pattern");
    expect(res.message).toContain("auth-implementation");
  });

  it("includes conflict warning in execute intent response", async () => {
    const teamCoordinator = {
      detectConflicts: vi.fn().mockResolvedValue([
        {
          type: "file_overlap",
          description: 'File "auth.ts" is being modified by 2 agents simultaneously.',
          parties: ["session-1", "session-2"],
          suggestion: "Coordinate changes",
        },
      ]),
      getTeamStatus: vi.fn(),
      getWorkloadDistribution: vi.fn(),
    };

    const deps = makeDeps({ teamCoordinator });
    const orchestrator = createChatOrchestrator(deps);

    const res = await orchestrator.orchestrate(
      makeRequest({ message: "fix auth bug", projectId: "p1" }),
    );

    expect(res.message).toContain("Note:");
    expect(res.message).toContain("auth.ts");
    expect(res.message).toContain("2 agents");
  });

  it("includes progress tracking in status query", async () => {
    const teamCoordinator = {
      getWorkloadDistribution: vi.fn().mockResolvedValue({
        totalActiveAgents: 3,
        totalActiveTasks: 5,
        byProject: [],
        byAgentType: [],
        isBalanced: true,
      }),
      detectConflicts: vi.fn(),
      getTeamStatus: vi.fn(),
    };

    const deps = makeDeps({
      teamCoordinator,
      projectStore: {
        list: vi.fn().mockResolvedValue([
          { id: "p1", name: "Alpha", repoPath: "/alpha" },
        ]),
      },
    });
    const orchestrator = createChatOrchestrator(deps);

    const res = await orchestrator.orchestrate(
      makeRequest({ message: "status" }),
    );

    expect(res.message).toContain("3 agents running");
    expect(res.message).toContain("5 tasks");
  });

  it("help message includes autonomy section", async () => {
    const deps = makeDeps();
    const orchestrator = createChatOrchestrator(deps);

    const res = await orchestrator.orchestrate(
      makeRequest({ message: "help" }),
    );

    expect(res.message).toContain("Autonomy");
    expect(res.message).toContain("auto-approval");
  });
});
