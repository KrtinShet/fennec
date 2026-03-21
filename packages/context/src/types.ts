// --- Context Engine Types ---

/**
 * Input describing the task that needs context compiled.
 */
export interface TaskContext {
  taskId: string;
  title: string;
  description: string;
  projectId: string;
  projectPath: string;
  fileScope?: string[];
  dependencies?: string[];
  role?: string;
}

/**
 * A single chunk of context gathered from a source.
 */
export interface ContextChunk {
  source: string;
  content: string;
  relevance?: number;
  tokenEstimate: number;
  metadata: Record<string, unknown>;
}

/**
 * A source that can gather context chunks for a given task.
 */
export interface ContextSource {
  name: string;
  gather(task: TaskContext): Promise<ContextChunk[]>;
}

/**
 * The result of compiling context for a task.
 */
export interface CompiledContext {
  systemPrompt: string;
  chunks: ContextChunk[];
  totalTokens: number;
  sources: string[];
  compiledAt: Date;
  cacheKey: string;
}

/**
 * Options for the ContextCompiler.
 */
export interface ContextCompilerOptions {
  maxTokens: number;
  sources: string[];
  cacheTtlMs: number;
  llmRanking: boolean;
}

/**
 * Default compiler options.
 */
export const DEFAULT_COMPILER_OPTIONS: ContextCompilerOptions = {
  maxTokens: 50_000,
  sources: [],
  cacheTtlMs: 5 * 60 * 1000,
  llmRanking: true,
};

/**
 * Interface for the LLM ranker that scores context chunks by relevance.
 */
export interface LlmRanker {
  rank(task: TaskContext, chunks: ContextChunk[]): Promise<ContextChunk[]>;
}

/**
 * Interface for the context cache.
 */
export interface ContextCache {
  get(key: string): CompiledContext | undefined;
  set(key: string, value: CompiledContext): void;
  invalidate(key: string): void;
  clear(): void;
}
