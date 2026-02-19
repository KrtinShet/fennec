import { describe, it, expect, vi, afterEach } from "vitest";
import {
  RuntimeRegistry,
  StubAgentRuntime,
  createDefaultRegistry,
} from "../registry.js";
import type {
  AgentRuntime,
  AgentCapabilities,
  HealthStatus,
} from "@fennec/types";

// ─── Helpers ────────────────────────────────────────────────────────

function createMockRuntime(
  overrides?: Partial<AgentCapabilities>,
  healthResult?: HealthStatus,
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
  const runtime: AgentRuntime = {
    getCapabilities: () => caps,
    kill: vi.fn().mockResolvedValue(undefined),
    spawn: vi.fn(),
  };
  if (healthResult) {
    runtime.checkHealth = vi.fn().mockResolvedValue(healthResult);
  }
  return runtime;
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

  describe("healthCheck (legacy)", () => {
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

  describe("periodic health checks", () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("runs health checks and marks runtimes healthy", async () => {
      const registry = new RuntimeRegistry({ warn: vi.fn(), info: vi.fn() });
      const healthyResult: HealthStatus = {
        healthy: true,
        latencyMs: 10,
        lastChecked: new Date(),
        runtimeVersion: "1.0",
      };
      registry.register("claude", () =>
        createMockRuntime(undefined, healthyResult),
      );

      await registry.runHealthChecks();

      const statuses = registry.getHealthStatuses();
      expect(statuses).toHaveLength(1);
      expect(statuses[0]!.healthy).toBe(true);
      expect(statuses[0]!.consecutiveFailures).toBe(0);
    });

    it("marks runtime unhealthy after consecutive failures reach threshold", async () => {
      const logger = { warn: vi.fn(), info: vi.fn() };
      const registry = new RuntimeRegistry(logger);
      registry.register("claude", () => {
        throw new Error("Binary not found");
      });

      // Run 3 times (default failureThreshold)
      await registry.runHealthChecks();
      await registry.runHealthChecks();
      await registry.runHealthChecks();

      const status = registry.getHealthStatus("claude");
      expect(status!.healthy).toBe(false);
      expect(status!.consecutiveFailures).toBe(3);
      expect(status!.error).toContain("Binary not found");
      expect(logger.warn).toHaveBeenCalledWith(
        expect.stringContaining("now unhealthy"),
        expect.any(Object),
      );
    });

    it("marks runtime healthy after success threshold", async () => {
      const logger = { warn: vi.fn(), info: vi.fn() };
      const registry = new RuntimeRegistry(logger);

      // First, make it unhealthy
      let shouldFail = true;
      registry.register("claude", () => {
        if (shouldFail) throw new Error("fail");
        return createMockRuntime();
      });

      await registry.runHealthChecks();
      await registry.runHealthChecks();
      await registry.runHealthChecks();
      expect(registry.getHealthStatus("claude")!.healthy).toBe(false);

      // Now make it succeed
      shouldFail = false;
      await registry.runHealthChecks();

      const status = registry.getHealthStatus("claude");
      expect(status!.healthy).toBe(true);
      expect(status!.consecutiveSuccesses).toBe(1);
    });

    it("uses checkHealth when available on the runtime", async () => {
      const registry = new RuntimeRegistry({ warn: vi.fn(), info: vi.fn() });
      const checkHealth = vi.fn().mockResolvedValue({
        healthy: true,
        latencyMs: 42,
        lastChecked: new Date(),
        runtimeVersion: "2.0",
      });
      const runtime = createMockRuntime();
      runtime.checkHealth = checkHealth;
      registry.register("claude", () => runtime);

      await registry.runHealthChecks();

      expect(checkHealth).toHaveBeenCalled();
      const status = registry.getHealthStatus("claude");
      expect(status!.latencyMs).toBe(42);
    });

    it("handles checkHealth timeout", async () => {
      const registry = new RuntimeRegistry({ warn: vi.fn(), info: vi.fn() });
      const runtime = createMockRuntime();
      runtime.checkHealth = () =>
        new Promise((resolve) =>
          setTimeout(
            () =>
              resolve({
                healthy: true,
                latencyMs: 0,
                lastChecked: new Date(),
              }),
            10000,
          ),
        );
      registry.register("claude", () => runtime);

      // Use a very short timeout
      registry.startHealthChecks({ timeoutMs: 10, intervalMs: 999999 });
      // Wait for the initial check to run
      await new Promise((r) => setTimeout(r, 100));
      registry.stopHealthChecks();

      const status = registry.getHealthStatus("claude");
      expect(status!.consecutiveFailures).toBe(1);
      expect(status!.error).toContain("timed out");
    });

    it("startHealthChecks and stopHealthChecks manage the interval", () => {
      const registry = new RuntimeRegistry({ warn: vi.fn(), info: vi.fn() });
      registry.register("claude", () => createMockRuntime());

      registry.startHealthChecks({ intervalMs: 100000 });
      registry.stopHealthChecks();
      // Should not throw and interval should be cleared
    });
  });

  describe("automatic failover", () => {
    it("fails over to claude when requested runtime is unhealthy", async () => {
      const logger = { warn: vi.fn(), info: vi.fn() };
      const registry = new RuntimeRegistry(logger);
      const claudeRuntime = createMockRuntime();
      registry.register("claude", () => claudeRuntime);
      registry.register("gemini", () => {
        throw new Error("Gemini down");
      });

      // Make gemini unhealthy
      await registry.runHealthChecks();
      await registry.runHealthChecks();
      await registry.runHealthChecks();

      const resolved = registry.resolve("gemini");
      expect(resolved).toBe(claudeRuntime);
      expect(logger.warn).toHaveBeenCalledWith(
        expect.stringContaining("unhealthy"),
        expect.any(Object),
      );
    });

    it("fails over to any healthy runtime when claude is also unhealthy", async () => {
      const logger = { warn: vi.fn(), info: vi.fn() };
      const registry = new RuntimeRegistry(logger);
      const codexRuntime = createMockRuntime();

      registry.register("claude", () => {
        throw new Error("Claude down");
      });
      registry.register("gemini", () => {
        throw new Error("Gemini down");
      });
      registry.register("codex", () => codexRuntime);

      // Make claude and gemini unhealthy, codex stays healthy
      await registry.runHealthChecks();
      await registry.runHealthChecks();
      await registry.runHealthChecks();

      const resolved = registry.resolve("claude");
      expect(resolved).toBe(codexRuntime);
    });

    it("throws when no healthy runtimes exist", async () => {
      const logger = { warn: vi.fn(), info: vi.fn() };
      const registry = new RuntimeRegistry(logger);

      registry.register("claude", () => {
        throw new Error("Claude down");
      });
      registry.register("gemini", () => {
        throw new Error("Gemini down");
      });

      await registry.runHealthChecks();
      await registry.runHealthChecks();
      await registry.runHealthChecks();

      expect(() => registry.resolve("claude")).toThrow(
        "No healthy runtimes available",
      );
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

  it("reports healthy on checkHealth", async () => {
    const stub = new StubAgentRuntime("gemini");
    const result = await stub.checkHealth!();
    expect(result.healthy).toBe(true);
    expect(result.runtimeVersion).toBe("stub");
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
