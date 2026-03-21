import type { ContextChunk, ContextSource, TaskContext } from "../types.js";
import { estimateTokens } from "../token-counter.js";

/**
 * Create a context chunk with automatic token estimation.
 */
export function createChunk(
  source: string,
  content: string,
  metadata: Record<string, unknown> = {},
): ContextChunk {
  return {
    source,
    content,
    tokenEstimate: estimateTokens(content),
    metadata,
  };
}

/**
 * Abstract base for context sources that provides error isolation.
 * Each source's gather() is wrapped so failures don't crash the compiler.
 */
export function wrapSource(source: ContextSource): ContextSource {
  return {
    name: source.name,
    async gather(task: TaskContext): Promise<ContextChunk[]> {
      try {
        return await source.gather(task);
      } catch {
        // Return an empty array on failure -- the compiler will continue
        // with other sources.
        return [];
      }
    },
  };
}
