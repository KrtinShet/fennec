import type {
  KnowledgePlugin,
  KnowledgeEntry,
  SearchOptions,
  SearchResult,
  ProjectContext,
  PluginModule,
} from "@fennec/core";
import _postgres from "postgres";
import { OpenAIEmbeddingProvider } from "./embeddings.js";
import { VectorStore } from "./store.js";
import { ContentIndexer } from "./indexer.js";
import { SemanticSearch } from "./search.js";
import { ContextCompiler } from "./context.js";

// Re-export all sub-modules
export { OpenAIEmbeddingProvider } from "./embeddings.js";
export type { EmbeddingProvider, OpenAIEmbeddingConfig } from "./embeddings.js";
export { VectorStore } from "./store.js";
export type { VectorSearchOptions, VectorRecord, VectorSearchResult } from "./store.js";
export { ContentIndexer } from "./indexer.js";
export type { ChunkMetadata, Chunk } from "./indexer.js";
export { SemanticSearch } from "./search.js";
export { ContextCompiler } from "./context.js";
export type { ContextCompilerConfig } from "./context.js";

export interface KnowledgeConfig {
  openaiApiKey: string;
  openaiModel?: string;
  openaiDimensions?: number;
  databaseUrl: string;
}

class FennecKnowledge implements KnowledgePlugin {
  private readonly indexer: ContentIndexer;
  private readonly semanticSearch: SemanticSearch;
  private readonly contextCompiler: ContextCompiler;

  constructor(
    indexer: ContentIndexer,
    semanticSearch: SemanticSearch,
    contextCompiler: ContextCompiler,
  ) {
    this.indexer = indexer;
    this.semanticSearch = semanticSearch;
    this.contextCompiler = contextCompiler;
  }

  async index(entry: KnowledgeEntry): Promise<void> {
    await this.indexer.index(entry);
  }

  async search(
    query: string,
    options?: SearchOptions,
  ): Promise<SearchResult[]> {
    return this.semanticSearch.search(query, options);
  }

  async getContext(sessionId: string): Promise<ProjectContext> {
    return this.contextCompiler.getContext(sessionId);
  }
}

/** Plugin module for the loader. */
export const plugin: PluginModule<KnowledgePlugin> = {
  manifest: {
    name: "@fennec/knowledge",
    slot: "knowledge",
    version: "0.1.0",
  },
  create(config: unknown): KnowledgePlugin {
    const cfg = config as KnowledgeConfig;

    const sql = _postgres(cfg.databaseUrl);

    const embeddings = new OpenAIEmbeddingProvider({
      apiKey: cfg.openaiApiKey,
      model: cfg.openaiModel,
      dimensions: cfg.openaiDimensions,
    });

    const vectorStore = new VectorStore(sql);
    const indexer = new ContentIndexer(embeddings, vectorStore);
    const semanticSearch = new SemanticSearch(embeddings, vectorStore);
    const contextCompiler = new ContextCompiler(semanticSearch, sql);

    return new FennecKnowledge(indexer, semanticSearch, contextCompiler);
  },
};
