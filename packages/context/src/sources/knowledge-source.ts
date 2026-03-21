import type { ContextChunk, ContextSource, TaskContext } from "../types.js";
import { createChunk } from "./base.js";

/**
 * Interface for semantic search -- matches the existing SemanticSearch class
 * in packages/knowledge.
 */
export interface KnowledgeSearchFn {
  search(
    query: string,
    options?: { projectId?: string; limit?: number },
  ): Promise<
    Array<{
      entry: { type: string; content: string; metadata?: Record<string, unknown> };
      score: number;
    }>
  >;
}

/**
 * Knowledge source -- queries pgvector semantic search for relevant past entries.
 */
export function createKnowledgeSource(searchFn: KnowledgeSearchFn): ContextSource {
  return {
    name: "knowledge",

    async gather(task: TaskContext): Promise<ContextChunk[]> {
      const query = `${task.title} ${task.description}`.trim();
      if (!query) return [];

      const results = await searchFn.search(query, {
        projectId: task.projectId,
        limit: 5,
      });

      // Filter to results with meaningful relevance
      const relevant = results.filter((r) => r.score > 0.3);
      if (relevant.length === 0) return [];

      return relevant.map((r) =>
        createChunk(
          "knowledge",
          `[${r.entry.type}] ${r.entry.content}`,
          {
            type: "semantic-match",
            score: r.score,
            entryType: r.entry.type,
          },
        ),
      );
    },
  };
}
