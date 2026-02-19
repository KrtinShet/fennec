// ---------------------------------------------------------------------------
// Context Compilation Pipeline Types (E42-S01)
// ---------------------------------------------------------------------------

// -- Context Sources --------------------------------------------------------

/**
 * Identifies where a context fragment originated.
 */
export type ContextSource =
  | "conversation_history"
  | "task_details"
  | "workspace_identity"
  | "persona"
  | "skills"
  | "knowledge_docs"
  | "project_context"
  | "sprint_context"
  | "codebase_snippets"
  | "mcp_tools";

// -- Context Fragment -------------------------------------------------------

export interface ContextFragmentMetadata {
  [key: string]: unknown;
}

/**
 * A single piece of context collected from a source.
 */
export interface ContextFragment {
  id: string;
  source: ContextSource;
  content: string;
  tokenCount: number;
  relevanceScore: number;
  metadata: ContextFragmentMetadata;
}

// -- Token Budget -----------------------------------------------------------

/**
 * Section-level budget allocations as fractions of the available token budget.
 * Values should sum to <= 1.0.
 */
export interface SectionAllocations {
  identity: number;
  persona: number;
  skills: number;
  knowledge: number;
  conversationHistory: number;
  taskContext: number;
  codebaseSnippets: number;
}

/**
 * Token budget for a pipeline run.
 */
export interface TokenBudget {
  maxInputTokens: number;
  outputTokenReserve: number;
  sectionAllocations: SectionAllocations;
}

// -- Truncation Strategy ----------------------------------------------------

export type TruncationStrategy =
  | "priority_drop"
  | "tail_truncate"
  | "summarize";

// -- Pipeline Config --------------------------------------------------------

export interface RankingConfig {
  weights: {
    recency: number;
    semantic: number;
    priority: number;
  };
  sourcePriorities: Record<ContextSource, number>;
}

export interface CompressionConfig {
  /** Keep this many recent conversation turns uncompressed. */
  keepRecentTurns: number;
  /** Minimum relevance score to keep without compression. */
  minScoreThreshold: number;
}

export interface FormatConfig {
  /** Template style: xml tags or json structure. */
  templateStyle: "xml" | "json";
}

export interface CacheConfig {
  /** Whether to enable caching. */
  enabled: boolean;
  /** TTL in seconds for gathered context cache. */
  gatherTtlSeconds: number;
  /** TTL in seconds for compiled context cache. */
  compiledTtlSeconds: number;
}

export interface PipelineConfig {
  budgets: TokenBudget;
  ranking: RankingConfig;
  compression: CompressionConfig;
  format: FormatConfig;
  cache: CacheConfig;
  truncationStrategy: TruncationStrategy;
}

export const DEFAULT_PIPELINE_CONFIG: PipelineConfig = {
  budgets: {
    maxInputTokens: 80_000,
    outputTokenReserve: 16_000,
    sectionAllocations: {
      identity: 0.1,
      persona: 0.1,
      skills: 0.2,
      knowledge: 0.15,
      conversationHistory: 0.25,
      taskContext: 0.15,
      codebaseSnippets: 0.05,
    },
  },
  ranking: {
    weights: {
      recency: 0.3,
      semantic: 0.4,
      priority: 0.3,
    },
    sourcePriorities: {
      task_details: 1.0,
      workspace_identity: 0.9,
      persona: 0.8,
      skills: 0.7,
      conversation_history: 0.6,
      project_context: 0.5,
      sprint_context: 0.5,
      knowledge_docs: 0.4,
      codebase_snippets: 0.4,
      mcp_tools: 0.3,
    },
  },
  compression: {
    keepRecentTurns: 5,
    minScoreThreshold: 0.2,
  },
  format: {
    templateStyle: "xml",
  },
  cache: {
    enabled: true,
    gatherTtlSeconds: 300,
    compiledTtlSeconds: 120,
  },
  truncationStrategy: "priority_drop",
};

// -- Context Telemetry ------------------------------------------------------

export interface StageTiming {
  gather: number;
  rank: number;
  compress: number;
  format: number;
  budget: number;
}

export interface ContextTelemetry {
  totalDurationMs: number;
  stageDurations: StageTiming;
  tokenBreakdown: Record<ContextSource, number>;
  cacheHit: boolean;
  cacheKey: string | null;
  itemsGathered: number;
  itemsIncluded: number;
  itemsExcluded: number;
  compressionRatio: number;
}

// -- Context Packet ---------------------------------------------------------

/**
 * The final assembled context produced by the pipeline.
 */
export interface ContextPacket {
  fragments: ContextFragment[];
  totalTokens: number;
  budgetUsed: number;
  cacheKey: string;
  compiledAt: Date;
  telemetry: ContextTelemetry;
}

// -- Pipeline Stage Interfaces ----------------------------------------------

/**
 * Generic interface for a single pipeline stage.
 * Each stage transforms TInput into TOutput given the pipeline config.
 */
export interface PipelineStage<TInput, TOutput> {
  run(input: TInput, config: PipelineConfig): Promise<TOutput>;
}

// -- Compiler Interfaces ----------------------------------------------------

export interface CompileContextRequest {
  conversationId: string;
  executionContextId: string;
  turnId?: string;
  taskId?: string;
  workspaceId: string;
  projectId?: string;
  prompt: string;
  config?: Partial<PipelineConfig>;
}

/**
 * Top-level interface for the context compilation pipeline.
 */
export interface ContextCompiler {
  compile(request: CompileContextRequest): Promise<ContextPacket>;
}

// -- Error ------------------------------------------------------------------

export interface ContextCompilationError {
  code: string;
  message: string;
  stage?: string;
  cause?: unknown;
}
