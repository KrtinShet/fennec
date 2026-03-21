/**
 * Estimate token count for a string using the ~4 chars per token heuristic.
 * This is intentionally simple -- no tiktoken dependency needed.
 */
export function estimateTokens(text: string): number {
  if (text.length === 0) return 0;
  // ~4 characters per token for English text is a well-known approximation.
  // We round up to avoid underestimating.
  return Math.ceil(text.length / 4);
}

/**
 * Check if adding content would exceed the token budget.
 */
export function wouldExceedBudget(
  currentTokens: number,
  additionalText: string,
  maxTokens: number,
): boolean {
  return currentTokens + estimateTokens(additionalText) > maxTokens;
}
