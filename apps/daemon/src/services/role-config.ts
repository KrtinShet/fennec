/**
 * RoleConfigService — manages agent role configuration with a layered override chain.
 *
 * Merge priority (lowest to highest):
 *   DEFAULT_ROLE_MAPPING -> project overrides -> mission overrides
 *
 * The ModelRouter adds the final task-level override on top.
 */

export type AgentRole = "orchestrator" | "worker" | "validator" | "researcher";

export interface RoleConfig {
  agentPlugin: string;
  model?: string;
  runtimePlugin?: string;
  extraArgs?: string[];
}

export type RoleMapping = Record<AgentRole, RoleConfig>;

export const AGENT_ROLES: readonly AgentRole[] = [
  "orchestrator",
  "worker",
  "validator",
  "researcher",
] as const;

export const DEFAULT_ROLE_MAPPING: RoleMapping = {
  orchestrator: { agentPlugin: "claude-code", model: "opus", extraArgs: ["--print"] },
  worker: { agentPlugin: "claude-code", model: "sonnet" },
  validator: { agentPlugin: "claude-code", model: "sonnet", extraArgs: ["--print"] },
  researcher: { agentPlugin: "claude-code", model: "haiku", extraArgs: ["--print"] },
};

/** Deep-merge a base RoleConfig with a partial override. extraArgs are concatenated. */
function mergeRoleConfig(base: RoleConfig, override: Partial<RoleConfig>): RoleConfig {
  const merged: RoleConfig = {
    agentPlugin: override.agentPlugin ?? base.agentPlugin,
  };

  // model: override wins if present, otherwise keep base (if it existed)
  const model = override.model !== undefined ? override.model : base.model;
  if (model !== undefined) {
    merged.model = model;
  }

  // runtimePlugin: override wins if present, otherwise keep base
  const runtimePlugin = override.runtimePlugin !== undefined
    ? override.runtimePlugin
    : base.runtimePlugin;
  if (runtimePlugin !== undefined) {
    merged.runtimePlugin = runtimePlugin;
  }

  // extraArgs: concatenate base + override (both optional)
  const baseArgs = base.extraArgs ?? [];
  const overrideArgs = override.extraArgs ?? [];
  const combinedArgs = [...baseArgs, ...overrideArgs];
  if (combinedArgs.length > 0) {
    merged.extraArgs = combinedArgs;
  }

  return merged;
}

/** Type guard to check if a string is a valid AgentRole */
export function isAgentRole(value: string): value is AgentRole {
  return (AGENT_ROLES as readonly string[]).includes(value);
}

export class RoleConfigService {
  private defaults: RoleMapping;

  constructor(overrides?: Partial<RoleMapping>) {
    this.defaults = { ...DEFAULT_ROLE_MAPPING };
    if (overrides) {
      for (const role of AGENT_ROLES) {
        const override = overrides[role];
        if (override) {
          this.defaults[role] = mergeRoleConfig(this.defaults[role], override);
        }
      }
    }
  }

  /** Return the full default role mapping (with any constructor overrides applied). */
  getDefaults(): RoleMapping {
    return { ...this.defaults };
  }

  /** Return the default config for a specific role. */
  getRole(role: AgentRole): RoleConfig {
    return { ...this.defaults[role] };
  }

  /**
   * Resolve the final RoleConfig for a given role by merging:
   *   default <- project overrides <- mission overrides
   *
   * Both override maps are optional/nullable and keyed by AgentRole string.
   */
  resolve(
    role: AgentRole,
    projectOverrides?: Partial<Record<AgentRole, Partial<RoleConfig>>> | null,
    missionOverrides?: Partial<Record<AgentRole, Partial<RoleConfig>>> | null,
  ): RoleConfig {
    let config = this.getRole(role);

    // Apply project-level overrides
    if (projectOverrides) {
      const projectOverride = projectOverrides[role];
      if (projectOverride) {
        config = mergeRoleConfig(config, projectOverride);
      }
    }

    // Apply mission-level overrides
    if (missionOverrides) {
      const missionOverride = missionOverrides[role];
      if (missionOverride) {
        config = mergeRoleConfig(config, missionOverride);
      }
    }

    return config;
  }
}
