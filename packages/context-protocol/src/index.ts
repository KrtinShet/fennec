export type {
  AutoDevContext,
  TaskContext,
  ProjectContext,
  HistoryContext,
  ActiveWorkContext,
  GuardrailContext,
  CrossProjectContext,
  BusinessContext,
  AgentAdapter,
  ArchitectureInfo,
  Convention,
  Decision,
  RecentChange,
  PreviousSession,
  RelatedKnowledge,
} from './types.js';

export { buildAutoDevContext } from './builder.js';
export type { ContextBuilderInput } from './builder.js';

export {
  adaptContext,
  toClaudeCodeFormat,
  toCodexFormat,
  toGenericFormat,
} from './adapters/index.js';

export { writeContextFile, writeAgentContext } from './writer.js';
