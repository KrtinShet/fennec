import { describe, it, expect, vi } from "vitest";
import {
  RuntimeRegistry,
  StubAgentRuntime,
  createDefaultRegistry,
} from "../registry.js";
import type { AgentRuntime, AgentCapabilities } from "@fennec/types";

// ─── Helpers ────────────────────────────────────────────────────────

function createMockRuntime(
  overrides?: Partial<AgentCapabilities>,
): AgentRuntime {
  const caps: AgentCapabilities = {
    streaming: true,
    toolUse: true,
    imageInput: false,
    codeExecution: false,
    mcpSupport: false,
    supportedModels: ["test-model"],
    ...overrides,
  };
  return {
    getCapabilities: () => caps,
    kill: vi.fn().mockResolvedValue(undefined),
    spawn: vi.fn(),
  } as unknown as AgentRuntime;
}

// ─── Tests ──────────────────────────────────────────────────────────

describe("RuntimeRegistry", () => {
  describe("register and resolve", () => {
    it("registers and resolves a runtime by agent type", () => {
      const registry = new RuntimeRegistry();
      const mockRuntime = createMockRuntime();
      registry.register("claude", () => mockRuntime);

      const resolved = registry.resolve("claude");
      expect(resolved).toBe(mockRuntime);
    });

    it("resolves different runtimes for different agent types", () => {
      const registry = new RuntimeRegistry();
      const claudeRuntime = createMockRuntime();
      const geminiRuntime = createMockRuntime({ supportedModels: ["gemini"] });

      registry.register("claude", () => claudeRuntime);
      registry.register("gemini", () => geminiRuntime);

      expect(registry.resolve("claude")).toBe(claudeRuntime);
      expect(registry.resolve("gemini")).toBe(geminiRuntime);
    });
  });

  describe("listAvailable", () => {
    it("returns all registered agent types", () => {
      const registry = new RuntimeRegistry();
      registry.register("claude", () => createMockRuntime());
      registry.register("gemini", () => createMockRuntime());

      const available = registry.listAvailable();
      expect(available).toContain("claude");
      expect(available).toContain("gemini");
      expect(available).toHaveLength(2);
    });

    it("returns empty array when no runtimes registered", () => {
      const registry = new RuntimeRegistry();
      expect(registry.listAvailable()).toEqual([]);
    });
  });

  describe("fallback behavior", () => {
    it("falls back to claude when requested type is not registered", () => {
      const logger = { warn: vi.fn() };
      const registry = new RuntimeRegistry(logger);
      const claudeRuntime = createMockRuntime();
      registry.register("claude", () => claudeRuntime);

      const resolved = registry.resolve("gemini");
      expect(resolved).toBe(claudeRuntime);
      expect(logger.warn).toHaveBeenCalledWith(
        expect.stringContaining("falling back to 'claude'"),
        expect.objectContaining({ agentType: "gemini" }),
      );
    });

    it("throws when no runtimes are registered at all", () => {
      const registry = new RuntimeRegistry();
      expect(() => registry.resolve("claude")).toThrow(
        "No runtimes registered",
      );
    });

    it("throws when requested type and claude are both missing", () => {
      const registry = new RuntimeRegistry();
      registry.register("gemini", () => createMockRuntime());
      // gemini is registered but not claude, and we ask for codex
      // Should fall back to claude, but claude not registered
      // Actually, it should try the factory for "codex" first (not found),
      // then try claude fallback (not found), then throw
      expect(() => registry.resolve("codex")).toThrow();
    });
  });

  describe("workspace-scoped resolution", () => {
    it("resolves normally when no workspace config exists", () => {
      const registry = new RuntimeRegistry();
      const claudeRuntime = createMockRuntime();
      registry.register("claude", () => claudeRuntime);

      const resolved = registry.resolveForWorkspace("ws-1", "claude");
      expect(resolved).toBe(claudeRuntime);
    });

    it("allows enabled agent types for a workspace", () => {
      const registry = new RuntimeRegistry();
      const geminiRuntime = createMockRuntime();
      registry.register("claude", () => createMockRuntime());
      registry.register("gemini", () => geminiRuntime);

      registry.setWorkspaceConfig({
        workspaceId: "ws-1",
        enabledAgentTypes: ["claude", "gemini"],
      });

      const resolved = registry.resolveForWorkspace("ws-1", "gemini");
      expect(resolved).toBe(geminiRuntime);
    });

    it("falls back to default agent type when requested type is not enabled", () => {
      const logger = { warn: vi.fn() };
      const registry = new RuntimeRegistry(logger);
      const claudeRuntime = createMockRuntime();
      registry.register("claude", () => claudeRuntime);
      registry.register("gemini", () => createMockRuntime());

      registry.setWorkspaceConfig({
        workspaceId: "ws-1",
        enabledAgentTypes: ["claude"],
        defaultAgentType: "claude",
      });

      const resolved = registry.resolveForWorkspace("ws-1", "gemini");
      expect(resolved).toBe(claudeRuntime);
      expect(logger.warn).toHaveBeenCalledWith(
        expect.stringContaining("not enabled for workspace"),
        expect.objectContaining({ workspaceId: "ws-1", agentType: "gemini" }),
      );
    });

    it("defaults all runtimes when enabledAgentTypes is empty", () => {
      const registry = new RuntimeRegistry();
      const geminiRuntime = createMockRuntime();
      registry.register("gemini", () => geminiRuntime);

      registry.setWorkspaceConfig({
        workspaceId: "ws-1",
        enabledAgentTypes: [],
      });

      const resolved = registry.resolveForWorkspace("ws-1", "gemini");
      expect(resolved).toBe(geminiRuntime);
    });
  });

  describe("healthCheck", () => {
    it("reports healthy runtimes that can instantiate and report capabilities", async () => {
      const registry = new RuntimeRegistry();
      registry.register("claude", () => createMockRuntime());
      registry.register("gemini", () => createMockRuntime());

      const result = await registry.healthCheck();
      expect(result.healthy).toContain("claude");
      expect(result.healthy).toContain("gemini");
      expect(result.unhealthy).toHaveLength(0);
    });

    it("reports unhealthy runtimes that throw on instantiation", async () => {
      const registry = new RuntimeRegistry();
      registry.register("claude", () => createMockRuntime());
      registry.register("gemini", () => {
        throw new Error("Gemini API key missing");
      });

      const result = await registry.healthCheck();
      expect(result.healthy).toContain("claude");
      expect(result.unhealthy).toHaveLength(1);
      expect(result.unhealthy[0]!.agentType).toBe("gemini");
      expect(result.unhealthy[0]!.error).toContain("Gemini API key missing");
    });
  });
});

describe("StubAgentRuntime", () => {
  it("reports capabilities", () => {
    const stub = new StubAgentRuntime("gemini", { streaming: true });
    const caps = stub.getCapabilities();
    expect(caps.streaming).toBe(true);
    expect(caps.toolUse).toBe(false);
  });

  it("throws on kill", async () => {
    const stub = new StubAgentRuntime("codex");
    await expect(stub.kill("session-1")).rejects.toThrow("stub");
  });

  it("throws on spawn", async () => {
    const stub = new StubAgentRuntime("amp");
    const iter = stub.spawn({} as never);
    await expect(iter[Symbol.asyncIterator]().next()).rejects.toThrow("stub");
  });
});

describe("createDefaultRegistry", () => {
  it("creates a registry with stub adapters for non-claude types", () => {
    const registry = createDefaultRegistry();
    const available = registry.listAvailable();
    expect(available).toContain("gemini");
    expect(available).toContain("codex");
    expect(available).toContain("amp");
    expect(available).toContain("opencode");
  });

  it("registers claude when factory is provided", () => {
    const claudeRuntime = createMockRuntime();
    const registry = createDefaultRegistry(() => claudeRuntime);
    const resolved = registry.resolve("claude");
    expect(resolved).toBe(claudeRuntime);
  });

  it("stub adapters can be resolved and report capabilities", () => {
    const registry = createDefaultRegistry();
    const gemini = registry.resolve("gemini");
    expect(gemini.getCapabilities().streaming).toBe(true);
  });
});
