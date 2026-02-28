/**
 * ModelRouter — resolves the full execution configuration for a given agent role.
 *
 * Applies the layered override chain:
 *   DEFAULT_ROLE_MAPPING[role] <- projectOverrides[role] <- missionOverrides[role] <- taskOverrides
 *
 * Task-level agentPlugin and runtimePlugin take highest priority (these already
 * exist on the tasks table as per-task overrides).
 *
 * The output is a ResolvedConfig that TaskExecutor can use directly to select
 * the correct plugin implementations and CLI flags.
 */

import {
  RoleConfigService,
  type AgentRole,
  type RoleConfig,
  isAgentRole,
} from "./role-config.js";

export interface ResolvedConfig {
  agentPlugin: string;
  model?: string;
  runtimePlugin: string;
  extraArgs: string[];
}

export interface ResolveOptions {
  projectId?: string;
  projectRoleConfig?: Partial<Record<AgentRole, Partial<RoleConfig>>> | null;
  missionRoleConfig?: Partial<Record<AgentRole, Partial<RoleConfig>>> | null;
  taskOverrides?: { agentPlugin?: string; runtimePlugin?: string };
}

/** Convert an untyped roleOverrides record (from DB jsonb) to the typed form. */
function castRoleOverrides(
  raw: Record<string, unknown> | null | undefined,
): Partial<Record<AgentRole, Partial<RoleConfig>>> | null {
  if (!raw) return null;

  const result: Partial<Record<AgentRole, Partial<RoleConfig>>> = {};
  let hasEntries = false;

  for (const [key, value] of Object.entries(raw)) {
    if (!isAgentRole(key) || typeof value !== "object" || value === null) {
      continue;
    }

    const obj = value as Record<string, unknown>;
    const partial: Partial<RoleConfig> = {};

    if (typeof obj["agentPlugin"] === "string") {
      partial.agentPlugin = obj["agentPlugin"];
    }
    if (typeof obj["model"] === "string") {
      partial.model = obj["model"];
    }
    if (typeof obj["runtimePlugin"] === "string") {
      partial.runtimePlugin = obj["runtimePlugin"];
    }
    if (Array.isArray(obj["extraArgs"])) {
      partial.extraArgs = obj["extraArgs"].filter(
        (a): a is string => typeof a === "string",
      );
    }

    result[key] = partial;
    hasEntries = true;
  }

  return hasEntries ? result : null;
}

export class ModelRouter {
  constructor(private roleConfig: RoleConfigService) {}

  /**
   * Resolve a role to its full execution config, applying all override layers.
   *
   * Override priority (lowest to highest):
   *   defaults -> project -> mission -> task
   */
  resolve(role: AgentRole, options?: ResolveOptions): ResolvedConfig {
    // Step 1: merge defaults <- project <- mission via RoleConfigService
    const base = this.roleConfig.resolve(
      role,
      options?.projectRoleConfig,
      options?.missionRoleConfig,
    );

    // Step 2: apply task-level overrides (highest priority)
    const agentPlugin = options?.taskOverrides?.agentPlugin ?? base.agentPlugin;
    const runtimePlugin =
      options?.taskOverrides?.runtimePlugin
      ?? base.runtimePlugin
      ?? "process";

    const resolved: ResolvedConfig = {
      agentPlugin,
      runtimePlugin,
      extraArgs: base.extraArgs ?? [],
    };

    // Only include model if one was specified somewhere in the chain
    if (base.model !== undefined) {
      resolved.model = base.model;
    }

    return resolved;
  }

  /**
   * Convenience method: resolve for a specific task execution context.
   *
   * Accepts the raw shapes that come from the DB tables (task, project, mission)
   * and maps them into the typed override layers.
   */
  resolveForTask(
    role: AgentRole,
    task: { agentPlugin?: string | null; runtimePlugin?: string | null },
    project?: { roleConfig?: Record<string, unknown> | null },
    mission?: { config?: { roleOverrides?: Record<string, unknown> } | null },
  ): ResolvedConfig {
    // Build task overrides from the task record's nullable fields
    const taskOverrides: ResolveOptions["taskOverrides"] = {};
    if (task.agentPlugin) {
      taskOverrides.agentPlugin = task.agentPlugin;
    }
    if (task.runtimePlugin) {
      taskOverrides.runtimePlugin = task.runtimePlugin;
    }

    // Cast untyped DB jsonb into typed role config maps
    const projectRoleConfig = castRoleOverrides(
      project?.roleConfig as Record<string, unknown> | null | undefined,
    );

    const missionRoleConfig = castRoleOverrides(
      mission?.config?.roleOverrides as Record<string, unknown> | null | undefined,
    );

    return this.resolve(role, {
      projectRoleConfig,
      missionRoleConfig,
      taskOverrides:
        Object.keys(taskOverrides).length > 0 ? taskOverrides : undefined,
    });
  }
}
