import type { AgentType, IAgentAdapter } from "./adapter.types.js";
import { ClaudeAdapter } from "./adapters/claude.js";
import { GeminiAdapter } from "./adapters/gemini.js";
import { CodexAdapter } from "./adapters/codex.js";
import { AmpAdapter } from "./adapters/amp.js";
import { OpenCodeAdapter } from "./adapters/opencode.js";

/**
 * Registry of available agent adapters.
 * Maps agent type identifiers to their adapter implementations.
 */
export class AgentRegistry {
  private adapters = new Map<AgentType, IAgentAdapter>();

  /** Register an adapter for the given agent type */
  register(type: AgentType, adapter: IAgentAdapter): void {
    this.adapters.set(type, adapter);
  }

  /** Get the adapter for the given agent type, or undefined if not registered */
  get(type: AgentType): IAgentAdapter | undefined {
    return this.adapters.get(type);
  }

  /** List all registered agent types */
  listRegistered(): AgentType[] {
    return [...this.adapters.keys()];
  }
}

/** Default registry singleton with Claude pre-registered */
export function createDefaultRegistry(): AgentRegistry {
  const registry = new AgentRegistry();
  registry.register("claude", new ClaudeAdapter());
  registry.register("gemini", new GeminiAdapter());
  registry.register("codex", new CodexAdapter());
  registry.register("amp", new AmpAdapter());
  registry.register("opencode", new OpenCodeAdapter());
  return registry;
}

export const defaultRegistry = createDefaultRegistry();
