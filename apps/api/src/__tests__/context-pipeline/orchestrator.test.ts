// ---------------------------------------------------------------------------
// E42-S07 Pipeline Orchestrator Tests
// ---------------------------------------------------------------------------

import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  ContextOrchestrator,
  compilePipelineContext,
  type PipelineRequest,
} from "../../services/context-pipeline/orchestrator";
import type { ContextFragment, ContextPacket } from "@fennec/types";
import { DEFAULT_PIPELINE_CONFIG } from "@fennec/types";

// ─── Mocks ───────────────────────────────────────────────────────────────────

vi.mock("../../services/context-pipeline/thread-history-compiler", () => ({
  compileThreadHistory: vi.fn(),
}));
vi.mock("../../services/context-pipeline/workspace-settings-injector", () => ({
  injectWorkspaceSettings: vi.fn(),
}));
vi.mock("../../services/context-pipeline/codebase-snippet-injector", () => ({
  injectCodebaseSnippets: vi.fn(),
}));
vi.mock("../../services/context-pipeline/token-budget-enforcer", () => ({
  enforceTokenBudget: vi.fn(),
}));
vi.mock("../../services/context-pipeline/context-cache", () => ({
  ContextCache: vi.fn(),
  generateCacheKey: vi.fn().mockReturnValue("test-cache-key"),
}));

import { compileThreadHistory } from "../../services/context-pipeline/thread-history-compiler";
import { injectWorkspaceSettings } from "../../services/context-pipeline/workspace-settings-injector";
import { injectCodebaseSnippets } from "../../services/context-pipeline/codebase-snippet-injector";
import { enforceTokenBudget } from "../../services/context-pipeline/token-budget-enforcer";
import { ContextCache } from "../../services/context-pipeline/context-cache";

const mockCompileThreadHistory = vi.mocked(compileThreadHistory);
const mockInjectWorkspaceSettings = vi.mocked(injectWorkspaceSettings);
const mockInjectCodebaseSnippets = vi.mocked(injectCodebaseSnippets);
const mockEnforceTokenBudget = vi.mocked(enforceTokenBudget);
const MockContextCache = vi.mocked(ContextCache);

// ─── Fixtures ─────────────────────────────────────────────────────────────

function makeFragment(
  source: ContextFragment["source"],
  content = "test content that has some length",
): ContextFragment {
  return {
    id: `frag-${Math.random().toString(36).slice(2)}`,
    source,
    content,
    tokenCount: Math.ceil(content.length / 4),
    relevanceScore: 0.8,
    metadata: {},
  };
}

const THREAD_FRAG = makeFragment("conversation_history");
const WORKSPACE_FRAG = makeFragment("workspace_identity");
const CODEBASE_FRAG = makeFragment("codebase_snippets");

function makeRequest(
  overrides: Partial<PipelineRequest> = {},
): PipelineRequest {
  return {
    threadId: "thread-1",
    workspaceId: "ws-1",
    projectId: "proj-1",
    keywords: ["auth", "login"],
    ...overrides,
  };
}

// Minimal DB mock supporting the two queries in getThreadMeta:
//   Query 1: db.select({count}).from(threadMessage).where(...)  → [{count: 10}]
//   Query 2: db.select({id}).from(threadMessage).where(...).orderBy(...).limit(1) → [{id: "msg-latest"}]
function makeDb(): ConstructorParameters<typeof ContextOrchestrator>[0] {
  let callCount = 0;
  const db = {
    select: vi.fn().mockImplementation(() => {
      callCount++;
      const isCountQuery = callCount % 2 === 1; // odd calls = count, even = latest msg
      const whereResult = isCountQuery
        ? Promise.resolve([{ count: 10 }])
        : {
            orderBy: vi.fn().mockReturnValue({
              limit: vi.fn().mockResolvedValue([{ id: "msg-latest" }]),
            }),
          };
      return {
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue(whereResult),
        }),
      };
    }),
  };
  return db as unknown as ConstructorParameters<typeof ContextOrchestrator>[0];
}

// Reusable cache mock helpers
function makeCacheMiss() {
  return {
    get: vi.fn().mockResolvedValue(null),
    set: vi.fn().mockResolvedValue(undefined),
    invalidate: vi.fn().mockResolvedValue(undefined),
  } as unknown as ContextCache;
}

function makeCacheHit(packet: ContextPacket) {
  return {
    get: vi.fn().mockResolvedValue(packet),
    set: vi.fn().mockResolvedValue(undefined),
    invalidate: vi.fn().mockResolvedValue(undefined),
  } as unknown as ContextCache;
}

// ─── Setup ────────────────────────────────────────────────────────────────

beforeEach(() => {
  vi.clearAllMocks();
  delete process.env.USE_NEW_PIPELINE;

  // Default source mocks
  mockCompileThreadHistory.mockResolvedValue([THREAD_FRAG]);
  mockInjectWorkspaceSettings.mockResolvedValue([WORKSPACE_FRAG]);
  mockInjectCodebaseSnippets.mockResolvedValue([CODEBASE_FRAG]);

  // Default budget enforcer: pass all fragments through
  mockEnforceTokenBudget.mockImplementation(async (frags) => ({
    fragments: frags,
    telemetry: {
      itemsGathered: frags.length,
      itemsIncluded: frags.length,
      itemsExcluded: 0,
    },
  }));

  // Default: no ContextCache (no redis)
  MockContextCache.mockImplementation(() => makeCacheMiss());
});

// ─── Tests ────────────────────────────────────────────────────────────────

describe("ContextOrchestrator", () => {
  describe("full pipeline path (no redis / cache miss)", () => {
    it("invokes all three source compilers", async () => {
      const orchestrator = new ContextOrchestrator(makeDb());
      await orchestrator.compile(makeRequest());

      expect(mockCompileThreadHistory).toHaveBeenCalledOnce();
      expect(mockInjectWorkspaceSettings).toHaveBeenCalledOnce();
      expect(mockInjectCodebaseSnippets).toHaveBeenCalledOnce();
    });

    it("passes threadId and workspaceId to thread compiler", async () => {
      const db = makeDb();
      const orchestrator = new ContextOrchestrator(db);
      await orchestrator.compile(
        makeRequest({ threadId: "t-123", workspaceId: "ws-999" }),
      );

      expect(mockCompileThreadHistory).toHaveBeenCalledWith(
        db,
        expect.objectContaining({ threadId: "t-123", workspaceId: "ws-999" }),
      );
    });

    it("passes keywords and sandboxPath to codebase injector", async () => {
      const orchestrator = new ContextOrchestrator(makeDb());
      await orchestrator.compile(
        makeRequest({ keywords: ["auth"], sandboxPath: "/repo" }),
      );

      expect(mockInjectCodebaseSnippets).toHaveBeenCalledWith(
        expect.objectContaining({ keywords: ["auth"], sandboxPath: "/repo" }),
      );
    });

    it("passes all source fragments to budget enforcer", async () => {
      const orchestrator = new ContextOrchestrator(makeDb());
      await orchestrator.compile(makeRequest());

      expect(mockEnforceTokenBudget).toHaveBeenCalledOnce();
      const [fragments] = mockEnforceTokenBudget.mock.calls[0];
      // Should contain fragments from all 3 sources
      expect(fragments.some((f) => f.source === "conversation_history")).toBe(
        true,
      );
      expect(fragments.some((f) => f.source === "workspace_identity")).toBe(
        true,
      );
      expect(fragments.some((f) => f.source === "codebase_snippets")).toBe(
        true,
      );
    });

    it("returns a ContextPacket with required fields", async () => {
      const orchestrator = new ContextOrchestrator(makeDb());
      const result = await orchestrator.compile(makeRequest());

      expect(result.fromCache).toBe(false);
      expect(result.packet).toMatchObject({
        fragments: expect.any(Array),
        totalTokens: expect.any(Number),
        budgetUsed: expect.any(Number),
        cacheKey: expect.any(String),
        compiledAt: expect.any(Date),
        telemetry: expect.any(Object),
      });
    });

    it("telemetry has timing, token breakdown, and cache status", async () => {
      const orchestrator = new ContextOrchestrator(makeDb());
      const result = await orchestrator.compile(makeRequest());

      const { telemetry } = result.packet;
      expect(telemetry.totalDurationMs).toBeGreaterThanOrEqual(0);
      expect(telemetry.stageDurations.gather).toBeGreaterThanOrEqual(0);
      expect(telemetry.stageDurations.budget).toBeGreaterThanOrEqual(0);
      expect(telemetry.cacheHit).toBe(false);
      expect(telemetry.itemsGathered).toBeGreaterThan(0);
      expect(telemetry.itemsIncluded).toBeGreaterThan(0);
    });

    it("token breakdown has all sources as keys", async () => {
      const orchestrator = new ContextOrchestrator(makeDb());
      const result = await orchestrator.compile(makeRequest());

      const { tokenBreakdown } = result.packet.telemetry;
      expect(tokenBreakdown).toHaveProperty("conversation_history");
      expect(tokenBreakdown).toHaveProperty("workspace_identity");
      expect(tokenBreakdown).toHaveProperty("codebase_snippets");
    });

    it("compiledAt is a Date", async () => {
      const orchestrator = new ContextOrchestrator(makeDb());
      const result = await orchestrator.compile(makeRequest());
      expect(result.packet.compiledAt).toBeInstanceOf(Date);
    });

    it("budgetUsed is between 0 and 1 for normal inputs", async () => {
      const orchestrator = new ContextOrchestrator(makeDb());
      const result = await orchestrator.compile(makeRequest());
      expect(result.packet.budgetUsed).toBeGreaterThanOrEqual(0);
      expect(result.packet.budgetUsed).toBeLessThanOrEqual(1);
    });

    it("cacheKey is a non-empty string", async () => {
      const orchestrator = new ContextOrchestrator(makeDb());
      const result = await orchestrator.compile(makeRequest());
      expect(typeof result.packet.cacheKey).toBe("string");
      expect(result.packet.cacheKey.length).toBeGreaterThan(0);
    });
  });

  describe("cache behavior", () => {
    it("skips ContextCache instantiation when no redis provided", async () => {
      const orchestrator = new ContextOrchestrator(makeDb()); // no redis
      await orchestrator.compile(makeRequest());
      // ContextCache should not have been instantiated at all
      expect(MockContextCache).not.toHaveBeenCalled();
    });

    it("returns fromCache=false when cache returns a miss", async () => {
      const cacheInstance = makeCacheMiss();
      const orchestrator = new ContextOrchestrator(makeDb(), {
        cache: cacheInstance,
      });
      const result = await orchestrator.compile(makeRequest());

      expect(result.fromCache).toBe(false);
      expect(cacheInstance.get).toHaveBeenCalledOnce();
    });

    it("returns cached packet on hit without calling compilers", async () => {
      const cachedPacket: ContextPacket = {
        fragments: [THREAD_FRAG],
        totalTokens: 10,
        budgetUsed: 0.1,
        cacheKey: "test-cache-key",
        compiledAt: new Date(),
        telemetry: {
          totalDurationMs: 5,
          stageDurations: {
            gather: 1,
            rank: 0,
            compress: 0,
            format: 0,
            budget: 1,
          },
          tokenBreakdown: {
            conversation_history: 10,
            task_details: 0,
            workspace_identity: 0,
            persona: 0,
            skills: 0,
            knowledge_docs: 0,
            project_context: 0,
            sprint_context: 0,
            codebase_snippets: 0,
            mcp_tools: 0,
          },
          cacheHit: true,
          cacheKey: "test-cache-key",
          itemsGathered: 1,
          itemsIncluded: 1,
          itemsExcluded: 0,
          compressionRatio: 1,
        },
      };

      const cacheInstance = makeCacheHit(cachedPacket);
      const orchestrator = new ContextOrchestrator(makeDb(), {
        cache: cacheInstance,
      });
      const result = await orchestrator.compile(makeRequest());

      expect(result.fromCache).toBe(true);
      expect(result.packet).toBe(cachedPacket);
      expect(mockCompileThreadHistory).not.toHaveBeenCalled();
      expect(mockEnforceTokenBudget).not.toHaveBeenCalled();
    });

    it("stores compiled packet in cache after a miss", async () => {
      const cacheInstance = makeCacheMiss();
      const orchestrator = new ContextOrchestrator(makeDb(), {
        cache: cacheInstance,
      });
      await orchestrator.compile(makeRequest());

      expect(cacheInstance.set).toHaveBeenCalledOnce();
      const [, packet] = (cacheInstance.set as ReturnType<typeof vi.fn>).mock
        .calls[0];
      expect(packet).toMatchObject({ fragments: expect.any(Array) });
    });

    it("does not store in cache when cache.enabled is false", async () => {
      const cacheInstance = makeCacheMiss();
      const orchestrator = new ContextOrchestrator(makeDb(), {
        cache: cacheInstance,
      });
      await orchestrator.compile(
        makeRequest({
          config: {
            cache: {
              ...DEFAULT_PIPELINE_CONFIG.cache,
              enabled: false,
            },
          },
        }),
      );

      expect(cacheInstance.get).not.toHaveBeenCalled();
      expect(cacheInstance.set).not.toHaveBeenCalled();
    });
  });

  describe("graceful degradation", () => {
    it("succeeds when thread compiler fails", async () => {
      mockCompileThreadHistory.mockRejectedValue(new Error("DB timeout"));
      // enforceTokenBudget will receive only workspace + codebase frags
      mockEnforceTokenBudget.mockImplementation(async (frags) => ({
        fragments: frags,
        telemetry: {},
      }));

      const orchestrator = new ContextOrchestrator(makeDb());
      const result = await orchestrator.compile(makeRequest());

      // Should have workspace + codebase but not thread
      expect(
        result.packet.fragments.some(
          (f) => f.source === "conversation_history",
        ),
      ).toBe(false);
      expect(
        result.packet.fragments.some((f) => f.source === "workspace_identity"),
      ).toBe(true);
    });

    it("succeeds when codebase injector fails", async () => {
      mockInjectCodebaseSnippets.mockRejectedValue(
        new Error("Sandbox unavailable"),
      );
      mockEnforceTokenBudget.mockImplementation(async (frags) => ({
        fragments: frags,
        telemetry: {},
      }));

      const orchestrator = new ContextOrchestrator(makeDb());
      const result = await orchestrator.compile(makeRequest());

      expect(
        result.packet.fragments.some((f) => f.source === "codebase_snippets"),
      ).toBe(false);
      expect(
        result.packet.fragments.some(
          (f) => f.source === "conversation_history",
        ),
      ).toBe(true);
    });

    it("succeeds when workspace injector fails", async () => {
      mockInjectWorkspaceSettings.mockRejectedValue(
        new Error("Workspace not found"),
      );
      mockEnforceTokenBudget.mockImplementation(async (frags) => ({
        fragments: frags,
        telemetry: {},
      }));

      const orchestrator = new ContextOrchestrator(makeDb());
      const result = await orchestrator.compile(makeRequest());

      expect(
        result.packet.fragments.some((f) => f.source === "workspace_identity"),
      ).toBe(false);
      expect(
        result.packet.fragments.some(
          (f) => f.source === "conversation_history",
        ),
      ).toBe(true);
    });

    it("returns empty packet when all sources fail", async () => {
      mockCompileThreadHistory.mockRejectedValue(new Error("DB down"));
      mockInjectWorkspaceSettings.mockRejectedValue(new Error("DB down"));
      mockInjectCodebaseSnippets.mockRejectedValue(new Error("Sandbox down"));
      mockEnforceTokenBudget.mockResolvedValue({
        fragments: [],
        telemetry: { itemsGathered: 0, itemsIncluded: 0, itemsExcluded: 0 },
      });

      const orchestrator = new ContextOrchestrator(makeDb());
      const result = await orchestrator.compile(makeRequest());

      expect(result.packet.fragments).toHaveLength(0);
      expect(result.packet.totalTokens).toBe(0);
    });
  });

  describe("budget allocation", () => {
    it("passes TokenBudget and PipelineConfig to budget enforcer", async () => {
      const orchestrator = new ContextOrchestrator(makeDb());
      await orchestrator.compile(makeRequest());

      const [, budget, config] = mockEnforceTokenBudget.mock.calls[0];
      expect(budget).toMatchObject({
        maxInputTokens: expect.any(Number),
        outputTokenReserve: expect.any(Number),
        sectionAllocations: expect.any(Object),
      });
      expect(config).toMatchObject({
        truncationStrategy: expect.any(String),
      });
    });

    it("respects maxInputTokens override", async () => {
      const orchestrator = new ContextOrchestrator(makeDb());
      await orchestrator.compile(
        makeRequest({
          config: {
            budgets: {
              ...DEFAULT_PIPELINE_CONFIG.budgets,
              maxInputTokens: 10_000,
            },
          },
        }),
      );

      const [, budget] = mockEnforceTokenBudget.mock.calls[0];
      expect(budget.maxInputTokens).toBe(10_000);
    });

    it("allocates thread budget from conversationHistory section", async () => {
      const orchestrator = new ContextOrchestrator(makeDb());
      await orchestrator.compile(makeRequest());

      const threadCall = mockCompileThreadHistory.mock.calls[0][1];
      const available =
        DEFAULT_PIPELINE_CONFIG.budgets.maxInputTokens -
        DEFAULT_PIPELINE_CONFIG.budgets.outputTokenReserve;
      const expected = Math.floor(
        available *
          DEFAULT_PIPELINE_CONFIG.budgets.sectionAllocations
            .conversationHistory,
      );
      expect(threadCall.tokenBudget).toBe(expected);
    });
  });

  describe("compilePipelineContext (feature flag)", () => {
    it("returns null when USE_NEW_PIPELINE is unset", async () => {
      delete process.env.USE_NEW_PIPELINE;
      const result = await compilePipelineContext(makeDb(), makeRequest());
      expect(result).toBeNull();
      expect(mockCompileThreadHistory).not.toHaveBeenCalled();
    });

    it("returns null when USE_NEW_PIPELINE='false'", async () => {
      process.env.USE_NEW_PIPELINE = "false";
      const result = await compilePipelineContext(makeDb(), makeRequest());
      expect(result).toBeNull();
    });

    it("runs pipeline when USE_NEW_PIPELINE='true'", async () => {
      process.env.USE_NEW_PIPELINE = "true";
      const result = await compilePipelineContext(makeDb(), makeRequest());
      expect(result).not.toBeNull();
      expect(result?.packet).toBeDefined();
      expect(result?.fromCache).toBe(false);
    });
  });

  describe("compressionRatio telemetry", () => {
    it("is 1.0 when no fragments are excluded", async () => {
      const orchestrator = new ContextOrchestrator(makeDb());
      const result = await orchestrator.compile(makeRequest());
      // Default enforceTokenBudget passes all through → ratio = 1
      expect(result.packet.telemetry.compressionRatio).toBe(1);
    });

    it("is < 1 when budget enforcer drops fragments", async () => {
      // 3 in, 1 out
      mockEnforceTokenBudget.mockResolvedValue({
        fragments: [THREAD_FRAG],
        telemetry: {},
      });

      const orchestrator = new ContextOrchestrator(makeDb());
      const result = await orchestrator.compile(makeRequest());

      expect(result.packet.telemetry.compressionRatio).toBeLessThan(1);
    });

    it("is 1.0 when no fragments are gathered at all", async () => {
      mockCompileThreadHistory.mockResolvedValue([]);
      mockInjectWorkspaceSettings.mockResolvedValue([]);
      mockInjectCodebaseSnippets.mockResolvedValue([]);
      mockEnforceTokenBudget.mockResolvedValue({
        fragments: [],
        telemetry: {},
      });

      const orchestrator = new ContextOrchestrator(makeDb());
      const result = await orchestrator.compile(makeRequest());
      expect(result.packet.telemetry.compressionRatio).toBe(1);
    });
  });
});
