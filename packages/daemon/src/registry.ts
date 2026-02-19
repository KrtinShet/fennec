import type { AgentRuntime, AgentCapabilities } from "@fennec/types";
import type { AgentType, IAgentAdapter } from "./adapter.types.js";
import { ClaudeAdapter } from "./adapters/claude.js";
import { GeminiAdapter } from "./adapters/gemini.js";
import { CodexAdapter } from "./adapters/codex.js";
import { AmpAdapter } from "./adapters/amp.js";
import { OpenCodeAdapter } from "./adapters/opencode.js";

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

// ─── RuntimeRegistry ────────────────────────────────────────────────

/**
 * Dynamic registry for AgentRuntime implementations.
 * Supports registration via factory functions, workspace-scoped resolution,
 * and fallback to Claude when a requested runtime is unavailable.
 */
export class RuntimeRegistry {
  private factories = new Map<AgentType, RuntimeFactory>();
  private workspaceConfigs = new Map<string, WorkspaceRuntimeConfig>();
  private logger: {
    warn: (msg: string, meta?: Record<string, unknown>) => void;
  };

  constructor(logger?: {
    warn: (msg: string, meta?: Record<string, unknown>) => void;
  }) {
    this.logger = logger ?? {
      warn: (msg: string) => console.warn(`[RuntimeRegistry] ${msg}`),
    };
  }

  /** Register a factory for the given agent type. */
  register(agentType: AgentType, factory: RuntimeFactory): void {
    this.factories.set(agentType, factory);
  }

  /** Resolve and instantiate an AgentRuntime for the given agent type. */
  resolve(agentType: AgentType): AgentRuntime {
    const factory = this.factories.get(agentType);
    if (factory) {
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

  /**
   * Health check: verify all registered runtimes can be instantiated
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
        // Verify the runtime can report capabilities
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
