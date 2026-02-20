// ─── Agent Provider Types ──────────────────────────────────────────────
// Configuration for LLM providers that power Fennec's coding agents.
// All providers are Anthropic-compatible (use Claude CLI with env var overrides).

/** Supported agent provider identifiers. */
export type AgentProvider = "claude" | "glm" | "minimax" | "openai";

/** Model metadata for a provider's available models. */
export interface ProviderModel {
  /** Unique model identifier (e.g., "glm-4.7", "claude-sonnet-4-5"). */
  id: string;
  /** Full display name (e.g., "GLM 4.7"). */
  name: string;
  /** Short name for compact UIs (e.g., "GLM 4.7"). */
  shortName: string;
  /** Provider that serves this model. */
  provider: AgentProvider;
  /** Relative speed tier. */
  speed: "fast" | "medium" | "slow";
  /** Relative cost tier. */
  cost: "$" | "$$" | "$$$" | "$$$$";
  /** Maps to the gateway model slug passed to `claude --model <slug>`. */
  modelSlug: "sonnet" | "opus" | "haiku";
}

/** Static configuration for an agent provider. */
export interface AgentProviderConfig {
  /** Display name. */
  name: string;
  /** Anthropic-compatible proxy base URL. Null = use default (Anthropic direct). */
  baseUrl: string | null;
  /** Env var name for the auth token. Null = use default Claude CLI auth. */
  envTokenKey: string | null;
  /** Default models shipped with this provider. */
  defaultModels: ProviderModel[];
}

// ─── Provider Configurations ──────────────────────────────────────────

export const AGENT_PROVIDER_CONFIGS: Record<
  AgentProvider,
  AgentProviderConfig
> = {
  claude: {
    name: "Claude",
    baseUrl: null,
    envTokenKey: null,
    defaultModels: [
      {
        id: "claude-sonnet-4-5",
        name: "Claude Sonnet 4.5",
        shortName: "Sonnet 4.5",
        provider: "claude",
        speed: "fast",
        cost: "$$",
        modelSlug: "sonnet",
      },
      {
        id: "claude-opus-4-6",
        name: "Claude Opus 4.6",
        shortName: "Opus 4.6",
        provider: "claude",
        speed: "medium",
        cost: "$$$$",
        modelSlug: "opus",
      },
      {
        id: "claude-haiku-4-5",
        name: "Claude Haiku 4.5",
        shortName: "Haiku 4.5",
        provider: "claude",
        speed: "fast",
        cost: "$",
        modelSlug: "haiku",
      },
    ],
  },
  glm: {
    name: "GLM (Z.AI)",
    baseUrl: "https://api.z.ai/api/anthropic",
    envTokenKey: "ANTHROPIC_AUTH_TOKEN",
    defaultModels: [
      {
        id: "glm-4.7",
        name: "GLM 4.7",
        shortName: "GLM 4.7",
        provider: "glm",
        speed: "fast",
        cost: "$$",
        modelSlug: "sonnet",
      },
      {
        id: "glm-4.5-air",
        name: "GLM 4.5 Air",
        shortName: "GLM 4.5 Air",
        provider: "glm",
        speed: "fast",
        cost: "$",
        modelSlug: "haiku",
      },
    ],
  },
  minimax: {
    name: "Minimax",
    baseUrl: "https://api.minimax.chat/v1/anthropic",
    envTokenKey: "ANTHROPIC_AUTH_TOKEN",
    defaultModels: [
      {
        id: "minimax-m1",
        name: "MiniMax M1",
        shortName: "M1",
        provider: "minimax",
        speed: "fast",
        cost: "$$",
        modelSlug: "sonnet",
      },
      {
        id: "minimax-s1",
        name: "MiniMax S1",
        shortName: "S1",
        provider: "minimax",
        speed: "fast",
        cost: "$",
        modelSlug: "haiku",
      },
    ],
  },
  openai: {
    name: "OpenAI",
    baseUrl: "https://api.openai.com/v1/anthropic",
    envTokenKey: "ANTHROPIC_AUTH_TOKEN",
    defaultModels: [
      {
        id: "gpt-4o",
        name: "GPT-4o",
        shortName: "GPT-4o",
        provider: "openai",
        speed: "medium",
        cost: "$$$",
        modelSlug: "opus",
      },
      {
        id: "gpt-4-turbo",
        name: "GPT-4 Turbo",
        shortName: "GPT-4T",
        provider: "openai",
        speed: "slow",
        cost: "$$$",
        modelSlug: "opus",
      },
      {
        id: "gpt-3.5-turbo",
        name: "GPT-3.5 Turbo",
        shortName: "3.5T",
        provider: "openai",
        speed: "fast",
        cost: "$",
        modelSlug: "haiku",
      },
    ],
  },
};
