/**
 * Agent model pricing table.
 * Prices are per-million tokens in USD.
 * Source: public pricing pages as of 2025-05.
 */

interface ModelPricing {
  inputPerMillion: number;
  outputPerMillion: number;
  cacheReadPerMillion?: number;
}

const MODEL_PRICING: Record<string, ModelPricing> = {
  // Anthropic Claude models
  "claude-opus-4-6": {
    inputPerMillion: 15,
    outputPerMillion: 75,
    cacheReadPerMillion: 1.5,
  },
  "claude-sonnet-4-6": {
    inputPerMillion: 3,
    outputPerMillion: 15,
    cacheReadPerMillion: 0.3,
  },
  "claude-haiku-4-5": {
    inputPerMillion: 0.8,
    outputPerMillion: 4,
    cacheReadPerMillion: 0.08,
  },
  "claude-sonnet-4-5": {
    inputPerMillion: 3,
    outputPerMillion: 15,
    cacheReadPerMillion: 0.3,
  },
  "claude-opus-4-5": {
    inputPerMillion: 15,
    outputPerMillion: 75,
    cacheReadPerMillion: 1.5,
  },
  // Legacy model IDs
  opus: { inputPerMillion: 15, outputPerMillion: 75, cacheReadPerMillion: 1.5 },
  sonnet: {
    inputPerMillion: 3,
    outputPerMillion: 15,
    cacheReadPerMillion: 0.3,
  },
  haiku: {
    inputPerMillion: 0.8,
    outputPerMillion: 4,
    cacheReadPerMillion: 0.08,
  },
  claude: {
    inputPerMillion: 3,
    outputPerMillion: 15,
    cacheReadPerMillion: 0.3,
  },

  // OpenAI models
  "gpt-4o": { inputPerMillion: 2.5, outputPerMillion: 10 },
  "gpt-4o-mini": { inputPerMillion: 0.15, outputPerMillion: 0.6 },
  o3: { inputPerMillion: 10, outputPerMillion: 40 },
  "o3-mini": { inputPerMillion: 1.1, outputPerMillion: 4.4 },
  openai: { inputPerMillion: 2.5, outputPerMillion: 10 },

  // Google Gemini models
  "gemini-2.5-pro": { inputPerMillion: 1.25, outputPerMillion: 10 },
  "gemini-2.5-flash": { inputPerMillion: 0.15, outputPerMillion: 0.6 },
  gemini: { inputPerMillion: 1.25, outputPerMillion: 10 },
};

/** Default pricing when model is unknown. */
const DEFAULT_PRICING: ModelPricing = {
  inputPerMillion: 3,
  outputPerMillion: 15,
  cacheReadPerMillion: 0.3,
};

/**
 * Get pricing for a model. Falls back to default pricing for unknown models.
 */
export function getModelPricing(model: string): ModelPricing {
  // Try exact match first
  if (MODEL_PRICING[model]) return MODEL_PRICING[model];

  // Try prefix match (e.g. "claude-sonnet-4-6-20250101" -> "claude-sonnet-4-6")
  for (const [key, pricing] of Object.entries(MODEL_PRICING)) {
    if (model.startsWith(key)) return pricing;
  }

  return DEFAULT_PRICING;
}

/**
 * Estimate USD cost from token counts and model.
 */
export function estimateCostUsd(
  model: string,
  inputTokens: number,
  outputTokens: number,
  cacheReadTokens = 0,
): number {
  const pricing = getModelPricing(model);
  const inputCost = (inputTokens / 1_000_000) * pricing.inputPerMillion;
  const outputCost = (outputTokens / 1_000_000) * pricing.outputPerMillion;
  const cacheCost =
    pricing.cacheReadPerMillion != null
      ? (cacheReadTokens / 1_000_000) * pricing.cacheReadPerMillion
      : 0;
  return inputCost + outputCost + cacheCost;
}
