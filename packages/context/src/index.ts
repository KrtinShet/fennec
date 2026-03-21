// Types
export type {
  TaskContext,
  ContextChunk,
  ContextSource,
  CompiledContext,
  ContextCompilerOptions,
  LlmRanker,
  ContextCache,
} from "./types.js";
export { DEFAULT_COMPILER_OPTIONS } from "./types.js";

// Compiler
export {
  ContextCompiler,
  createClaudeRanker,
  createNoopRanker,
} from "./compiler.js";

// Cache
export { createContextCache, buildCacheKey } from "./cache.js";

// Token counter
export { estimateTokens, wouldExceedBudget } from "./token-counter.js";

// Sources
export {
  createChunk,
  wrapSource,
  createCodebaseSource,
  extractImports,
  createGitSource,
  createDecisionSource,
  createKnowledgeSource,
  createSessionSource,
  type DecisionRecord,
  type DecisionStore,
  type KnowledgeSearchFn,
  type SessionMessage,
  type SessionRecord,
  type SessionStore,
} from "./sources/index.js";

// Memory
export {
  type AgentMemory,
  type NewAgentMemory,
  type ExtractedMemory,
  type MemoryCategory,
  type MemoryStore,
  createInMemoryMemoryStore,
  extractMemories,
  parseMemoryResponse,
  createClaudeCliCaller,
  type LlmCaller,
} from "./memory/index.js";
