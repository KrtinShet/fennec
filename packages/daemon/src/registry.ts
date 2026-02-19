import type {
  AgentRuntime,
  AgentCapabilities,
  HealthStatus,
  HealthCheckConfig,
} from "@fennec/types";
import type { AgentType, IAgentAdapter } from "./adapter.types.js";
import { ClaudeAdapter } from "./adapters/claude.js";
import { GeminiAdapter } from "./adapters/gemini.js";
import { CodexAdapter } from "./adapters/codex.js";
import { AmpAdapter } from "./adapters/amp.js";
import { OpenCodeAdapter } from "./adapters/opencode.js";
import { createOpenAIAgentsFactory } from "./adapters/openai-protocol.js";

// ─── Types ──────────────────────────────────────────────────────────

/** Factory function that creates an AgentRuntime instance. */
export type RuntimeFactory = (config: RuntimeConfig) => AgentRuntime;

/** Configuration passed to a RuntimeFactory when creating an instance. */
export interface RuntimeConfig {
  /** Agent type being instantiated. */
  agentType: AgentType;
  /** Optional workspace-specific overrides. */
  workspaceId?: string;
  /** Extra options (adapter-specific). */
  options?: Record<string, unknown>;
}

/** Per-workspace configuration for which runtimes are available. */
export interface WorkspaceRuntimeConfig {
  /** Workspace identifier. */
  workspaceId: string;
  /** Agent types enabled for this workspace. If empty/undefined, all registered runtimes are available. */
  enabledAgentTypes?: AgentType[];
  /** Default agent type for this workspace. Falls back to 'claude' if not set. */
  defaultAgentType?: AgentType;
}

/** Tracked health state for a single runtime. */
export interface RuntimeHealthState {
  agentType: AgentType;
  healthy: boolean;
  latencyMs: number;
  lastChecked: Date;
  consecutiveFailures: number;
  consecutiveSuccesses: number;
  error?: string;
  runtimeVersion?: string;
}

// ─── Default health check config ────────────────────────────────────

const DEFAULT_HEALTH_CONFIG: HealthCheckConfig = {
  intervalMs: 60_000,
  timeoutMs: 5_000,
  failureThreshold: 3,
  successThreshold: 1,
};

// ─── RuntimeRegistry ────────────────────────────────────────────────

/**
 * Dynamic registry for AgentRuntime implementations.
 * Supports registration via factory functions, workspace-scoped resolution,
 * periodic health checks, and automatic failover to healthy alternatives.
 */
export class RuntimeRegistry {
  private factories = new Map<AgentType, RuntimeFactory>();
  private workspaceConfigs = new Map<string, WorkspaceRuntimeConfig>();
  private healthStates = new Map<AgentType, RuntimeHealthState>();
  private healthCheckInterval: ReturnType<typeof setInterval> | null = null;
  private healthConfig: HealthCheckConfig = { ...DEFAULT_HEALTH_CONFIG };
  private logger: {
    warn: (msg: string, meta?: Record<string, unknown>) => void;
    info?: (msg: string, meta?: Record<string, unknown>) => void;
  };

  constructor(logger?: {
    warn: (msg: string, meta?: Record<string, unknown>) => void;
    info?: (msg: string, meta?: Record<string, unknown>) => void;
  }) {
    this.logger = logger ?? {
      warn: (msg: string) => console.warn(`[RuntimeRegistry] ${msg}`),
      info: (msg: string) => console.log(`[RuntimeRegistry] ${msg}`),
    };
  }

  /** Register a factory for the given agent type. */
  register(agentType: AgentType, factory: RuntimeFactory): void {
    this.factories.set(agentType, factory);
    // Initialize health state as healthy (optimistic)
    this.healthStates.set(agentType, {
      agentType,
      healthy: true,
      latencyMs: 0,
      lastChecked: new Date(),
      consecutiveFailures: 0,
      consecutiveSuccesses: 0,
    });
  }

  /** Resolve and instantiate an AgentRuntime, with failover for unhealthy runtimes. */
  resolve(agentType: AgentType): AgentRuntime {
    const factory = this.factories.get(agentType);
    if (factory) {
      // Check health state — if unhealthy, try failover
      const state = this.healthStates.get(agentType);
      if (state && !state.healthy) {
        this.logger.warn(
          `Runtime '${agentType}' is unhealthy (${state.consecutiveFailures} consecutive failures), attempting failover`,
          { agentType, error: state.error },
        );
        return this.failover(agentType);
      }
      return factory({ agentType });
    }

    // Fallback to claude
    const claudeFactory = this.factories.get("claude");
    if (claudeFactory) {
      this.logger.warn(
        `Runtime '${agentType}' not registered, falling back to 'claude'`,
        { agentType },
      );
      return claudeFactory({ agentType: "claude" });
    }

    throw new Error(
      `No runtimes registered. Cannot resolve '${agentType}' and no fallback available.`,
    );
  }

  /** Find a healthy alternative runtime when the requested one is unhealthy. */
  private failover(unhealthyType: AgentType): AgentRuntime {
    // Try claude first if it's not the unhealthy one
    if (unhealthyType !== "claude") {
      const claudeState = this.healthStates.get("claude");
      const claudeFactory = this.factories.get("claude");
      if (claudeFactory && (!claudeState || claudeState.healthy)) {
        this.logger.warn(`Failing over from '${unhealthyType}' to 'claude'`, {
          unhealthyType,
        });
        return claudeFactory({ agentType: "claude" });
      }
    }

    // Try any other healthy runtime
    for (const [type, factory] of this.factories) {
      if (type === unhealthyType) continue;
      const state = this.healthStates.get(type);
      if (!state || state.healthy) {
        this.logger.warn(`Failing over from '${unhealthyType}' to '${type}'`, {
          unhealthyType,
          fallbackType: type,
        });
        return factory({ agentType: type });
      }
    }

    throw new Error(
      `No healthy runtimes available. '${unhealthyType}' is unhealthy and no fallback is healthy.`,
    );
  }

  /** List all registered agent types. */
  listAvailable(): AgentType[] {
    return [...this.factories.keys()];
  }

  /** Set workspace-scoped runtime configuration. */
  setWorkspaceConfig(config: WorkspaceRuntimeConfig): void {
    this.workspaceConfigs.set(config.workspaceId, config);
  }

  /** Resolve a runtime for a specific workspace, respecting workspace config. */
  resolveForWorkspace(workspaceId: string, agentType: AgentType): AgentRuntime {
    const wsConfig = this.workspaceConfigs.get(workspaceId);

    if (wsConfig?.enabledAgentTypes && wsConfig.enabledAgentTypes.length > 0) {
      if (!wsConfig.enabledAgentTypes.includes(agentType)) {
        const fallback = wsConfig.defaultAgentType ?? "claude";
        this.logger.warn(
          `Agent type '${agentType}' not enabled for workspace '${workspaceId}', using '${fallback}'`,
          { workspaceId, agentType, fallback },
        );
        return this.resolve(fallback);
      }
    }

    return this.resolve(agentType);
  }

  // ─── Health Check Infrastructure ──────────────────────────────────

  /** Start periodic health checks for all registered runtimes. */
  startHealthChecks(config?: Partial<HealthCheckConfig>): void {
    if (this.healthCheckInterval) {
      this.stopHealthChecks();
    }
    this.healthConfig = { ...DEFAULT_HEALTH_CONFIG, ...config };

    // Run immediately, then on interval
    void this.runHealthChecks();
    this.healthCheckInterval = setInterval(
      () => void this.runHealthChecks(),
      this.healthConfig.intervalMs,
    );
  }

  /** Stop periodic health checks. */
  stopHealthChecks(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = null;
    }
  }

  /** Run health checks for all registered runtimes. */
  async runHealthChecks(): Promise<void> {
    const checks = [...this.factories.entries()].map(
      async ([agentType, factory]) => {
        const state = this.healthStates.get(agentType) ?? {
          agentType,
          healthy: true,
          latencyMs: 0,
          lastChecked: new Date(),
          consecutiveFailures: 0,
          consecutiveSuccesses: 0,
        };

        const start = Date.now();
        try {
          const runtime = factory({ agentType });

          // Use runtime's checkHealth if available, otherwise just verify capabilities
          if (runtime.checkHealth) {
            const result = await Promise.race([
              runtime.checkHealth(),
              new Promise<never>((_, reject) =>
                setTimeout(
                  () => reject(new Error("Health check timed out")),
                  this.healthConfig.timeoutMs,
                ),
              ),
            ]);
            state.latencyMs = result.latencyMs;
            state.runtimeVersion = result.runtimeVersion;
            if (!result.healthy) {
              throw new Error(
                result.error ?? "Health check reported unhealthy",
              );
            }
          } else {
            runtime.getCapabilities();
            state.latencyMs = Date.now() - start;
          }

          // Success
          state.consecutiveSuccesses++;
          state.consecutiveFailures = 0;
          state.lastChecked = new Date();
          state.error = undefined;

          const wasUnhealthy = !state.healthy;
          if (
            state.consecutiveSuccesses >= this.healthConfig.successThreshold
          ) {
            state.healthy = true;
          }
          if (wasUnhealthy && state.healthy) {
            this.log("info", `Runtime '${agentType}' is now healthy`, {
              agentType,
            });
          }
        } catch (err) {
          // Failure
          state.consecutiveFailures++;
          state.consecutiveSuccesses = 0;
          state.latencyMs = Date.now() - start;
          state.lastChecked = new Date();
          state.error = err instanceof Error ? err.message : String(err);

          const wasHealthy = state.healthy;
          if (state.consecutiveFailures >= this.healthConfig.failureThreshold) {
            state.healthy = false;
          }
          if (wasHealthy && !state.healthy) {
            this.logger.warn(
              `Runtime '${agentType}' is now unhealthy after ${state.consecutiveFailures} consecutive failures`,
              { agentType, error: state.error },
            );
          }
        }

        this.healthStates.set(agentType, state);
      },
    );

    await Promise.allSettled(checks);
  }

  /** Get health status for all registered runtimes. */
  getHealthStatuses(): RuntimeHealthState[] {
    return [...this.healthStates.values()];
  }

  /** Get health status for a specific runtime. */
  getHealthStatus(agentType: AgentType): RuntimeHealthState | undefined {
    return this.healthStates.get(agentType);
  }

  private log(
    level: "info" | "warn",
    msg: string,
    meta?: Record<string, unknown>,
  ): void {
    if (level === "info" && this.logger.info) {
      this.logger.info(msg, meta);
    } else {
      this.logger.warn(msg, meta);
    }
  }

  /**
   * Legacy health check: verify all registered runtimes can be instantiated
   * and report their capabilities.
   */
  async healthCheck(): Promise<{
    healthy: AgentType[];
    unhealthy: { agentType: AgentType; error: string }[];
  }> {
    const healthy: AgentType[] = [];
    const unhealthy: { agentType: AgentType; error: string }[] = [];

    for (const agentType of this.factories.keys()) {
      try {
        const runtime = this.resolve(agentType);
        runtime.getCapabilities();
        healthy.push(agentType);
      } catch (err) {
        unhealthy.push({
          agentType,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    return { healthy, unhealthy };
  }
}

// ─── Stub Adapter ───────────────────────────────────────────────────

/**
 * Stub AgentRuntime for agents that don't have a real CLI adapter yet.
 * Throws on spawn/kill but reports basic capabilities.
 */
export class StubAgentRuntime implements AgentRuntime {
  private agentType: AgentType;
  private capabilities: AgentCapabilities;

  constructor(agentType: AgentType, capabilities?: Partial<AgentCapabilities>) {
    this.agentType = agentType;
    this.capabilities = {
      streaming: false,
      toolUse: false,
      imageInput: false,
      codeExecution: false,
      mcpSupport: false,
      supportedModels: [],
      ...capabilities,
    };
  }

  getCapabilities(): AgentCapabilities {
    return this.capabilities;
  }

  async checkHealth(): Promise<HealthStatus> {
    return {
      healthy: true,
      latencyMs: 0,
      lastChecked: new Date(),
      runtimeVersion: "stub",
    };
  }

  async kill(_sessionId: string): Promise<void> {
    throw new Error(
      `${this.agentType} adapter is a stub — kill() not implemented`,
    );
  }

  async *spawn(
    _input: import("@fennec/types").AgentInput,
  ): AsyncIterable<never> {
    throw new Error(
      `${this.agentType} adapter is a stub — spawn() not implemented`,
    );
  }
}

// ─── Default Registry Factory ───────────────────────────────────────

/** Create a default registry with Claude + stub adapters for other agents. */
export function createDefaultRegistry(
  claudeFactory?: RuntimeFactory,
  logger?: { warn: (msg: string, meta?: Record<string, unknown>) => void },
): RuntimeRegistry {
  const registry = new RuntimeRegistry(logger);

  // Register Claude (real adapter or provided factory)
  if (claudeFactory) {
    registry.register("claude", claudeFactory);
  }

  // Register stub adapters for other agent types
  registry.register(
    "gemini",
    () =>
      new StubAgentRuntime("gemini", {
        streaming: true,
        toolUse: true,
        supportedModels: ["gemini-2.5-pro", "gemini-2.5-flash"],
      }),
  );

  registry.register(
    "codex",
    () =>
      new StubAgentRuntime("codex", {
        streaming: true,
        toolUse: true,
        supportedModels: ["codex"],
      }),
  );

  registry.register(
    "amp",
    () =>
      new StubAgentRuntime("amp", {
        streaming: true,
        toolUse: true,
        supportedModels: ["amp"],
      }),
  );

  registry.register(
    "opencode",
    () =>
      new StubAgentRuntime("opencode", {
        streaming: true,
        toolUse: true,
        supportedModels: ["opencode"],
      }),
  );

  // Register OpenAI Agents adapter if feature flag is set
  try {
    const openAIFactory = createOpenAIAgentsFactory();
    if (openAIFactory) {
      registry.register("openai", openAIFactory);
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    (logger ?? { warn: console.warn }).warn(
      `OpenAI Agents adapter skipped: ${msg}`,
    );
  }

  return registry;
}

// ─── Legacy AgentRegistry (backward-compatible) ─────────────────────
// Used by daemon.ts until E47-S04 refactors it to use RuntimeRegistry.

/**
 * @deprecated Use RuntimeRegistry instead. This class is kept for backward
 * compatibility with daemon.ts which still uses IAgentAdapter.
 */
export class AgentRegistry {
  private adapters = new Map<AgentType, IAgentAdapter>();

  register(type: AgentType, adapter: IAgentAdapter): void {
    this.adapters.set(type, adapter);
  }

  get(type: AgentType): IAgentAdapter | undefined {
    return this.adapters.get(type);
  }

  listRegistered(): AgentType[] {
    return [...this.adapters.keys()];
  }
}

/** @deprecated Use createDefaultRegistry() with RuntimeRegistry instead. */
function createLegacyDefaultRegistry(): AgentRegistry {
  const registry = new AgentRegistry();
  registry.register("claude", new ClaudeAdapter());
  registry.register("gemini", new GeminiAdapter());
  registry.register("codex", new CodexAdapter());
  registry.register("amp", new AmpAdapter());
  registry.register("opencode", new OpenCodeAdapter());
  return registry;
}

/** @deprecated Use createDefaultRegistry() with RuntimeRegistry instead. */
export const defaultRegistry = createLegacyDefaultRegistry();
