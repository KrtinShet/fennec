import type { KnowledgeEntry, SearchOptions, SearchResult } from "@fennec/core";
import type { EmbeddingProvider } from "./embeddings.js";
import type { VectorStore, VectorSearchResult } from "./store.js";

export class SemanticSearch {
  private readonly embeddings: EmbeddingProvider;
  private readonly store: VectorStore;

  constructor(embeddings: EmbeddingProvider, store: VectorStore) {
    this.embeddings = embeddings;
    this.store = store;
  }

  /** Embed the query, perform vector search, and return ranked results. */
  async search(
    query: string,
    options?: SearchOptions,
  ): Promise<SearchResult[]> {
    const queryEmbedding = await this.embeddings.embed(query);

    const rows = await this.store.search(queryEmbedding, {
      limit: options?.limit ?? 10,
      threshold: options?.threshold ?? 0.8,
      projectId: options?.projectId,
      type: options?.type,
    });

    return rows.map((row) => toSearchResult(row));
  }
}

function toSearchResult(row: VectorSearchResult): SearchResult {
  // Cosine distance → similarity score (1 - distance)
  const score = 1 - Number(row.distance);

  const entry: KnowledgeEntry = {
    id: row.id,
    type: row.type as KnowledgeEntry["type"],
    content: row.content,
    metadata: row.metadata,
    projectId: row.projectId,
  };

  return { entry, score };
}
