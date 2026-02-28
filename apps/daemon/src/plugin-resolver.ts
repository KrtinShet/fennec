/**
 * Plugin resolution helper — centralizes the fallback chain
 * for selecting agent, runtime, and workspace plugins at execution time.
 *
 * Resolution order per slot:
 *   1. Explicit override (from request body or task/thread record)
 *   2. Project-level default (from project.config jsonb)
 *   3. Daemon default (first registered or env-var-selected)
 */

import type { PluginLoader } from "@fennec/core";
import type { AgentPlugin, RuntimePlugin, WorkspacePlugin } from "@fennec/core";

export interface PluginSelection {
  agentPlugin?: string | null;
  runtimePlugin?: string | null;
  workspacePlugin?: string | null;
}

export interface ResolvedPlugins {
  agent: AgentPlugin;
  agentName: string;
  runtime: RuntimePlugin | undefined;
  runtimeName: string | undefined;
  workspace: WorkspacePlugin;
  workspaceName: string;
}

/**
 * Resolve which plugin implementations to use for a given execution context.
 *
 * @param pluginLoader - The PluginLoader with all registered plugins
 * @param overrides - Explicit plugin name overrides (from task/thread/request body)
 * @param projectConfig - Optional project config for project-level defaults
 */
export function resolvePlugins(
  pluginLoader: PluginLoader,
  overrides: PluginSelection,
  projectConfig?: Record<string, unknown>,
): ResolvedPlugins {
  // Agent resolution
  const agentName = overrides.agentPlugin
    ?? (projectConfig?.["defaultAgent"] as string | undefined)
    ?? undefined;

  const agent = agentName
    ? pluginLoader.getByName("agent", agentName)
    : pluginLoader.get("agent");

  const resolvedAgentName = agentName
    ?? pluginLoader.listPlugins().find((m) => m.slot === "agent")?.name
    ?? "unknown";

  // Runtime resolution (optional slot)
  const runtimeName = overrides.runtimePlugin
    ?? (projectConfig?.["defaultRuntime"] as string | undefined)
    ?? undefined;

  const runtime = runtimeName
    ? pluginLoader.getByNameOptional("runtime", runtimeName)
    : pluginLoader.getOptional("runtime");

  const resolvedRuntimeName = runtimeName
    ?? pluginLoader.listPlugins().find((m) => m.slot === "runtime")?.name
    ?? undefined;

  // Workspace resolution
  const workspaceName = overrides.workspacePlugin
    ?? (projectConfig?.["defaultWorkspace"] as string | undefined)
    ?? undefined;

  const workspace = workspaceName
    ? pluginLoader.getByName("workspace", workspaceName)
    : pluginLoader.get("workspace");

  const resolvedWorkspaceName = workspaceName
    ?? pluginLoader.listPlugins().find((m) => m.slot === "workspace")?.name
    ?? "unknown";

  return {
    agent,
    agentName: resolvedAgentName,
    runtime,
    runtimeName: resolvedRuntimeName,
    workspace,
    workspaceName: resolvedWorkspaceName,
  };
}
