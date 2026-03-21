import type {
  AutoDevContext,
  TaskContext,
  ProjectContext,
  HistoryContext,
  ActiveWorkContext,
  GuardrailContext,
  CrossProjectContext,
  BusinessContext,
} from './types.js';

export interface ContextBuilderInput {
  task: TaskContext;
  project: ProjectContext;
  history?: Partial<HistoryContext>;
  activeWork?: ActiveWorkContext[];
  guardrails?: Partial<GuardrailContext>;
  crossProjectImpact?: CrossProjectContext[];
  businessContext?: Partial<BusinessContext>;
}

const DEFAULT_HISTORY: HistoryContext = {
  recentChanges: [],
  previousSessions: [],
  relatedKnowledge: [],
};

const DEFAULT_GUARDRAILS: GuardrailContext = {
  protectedPaths: [],
  forbiddenPaths: [],
  requiredChecks: [],
  maxFilesChanged: 50,
  agentInstructions: [],
};

const DEFAULT_BUSINESS_CONTEXT: BusinessContext = {
  businessReason: '',
  customerFeedback: '',
  impactLevel: 'medium',
  deadline: '',
};

export function buildAutoDevContext(input: ContextBuilderInput): AutoDevContext {
  const history: HistoryContext = {
    ...DEFAULT_HISTORY,
    ...input.history,
  };

  const guardrails: GuardrailContext = {
    ...DEFAULT_GUARDRAILS,
    ...input.guardrails,
  };

  const businessContext: BusinessContext = {
    ...DEFAULT_BUSINESS_CONTEXT,
    ...input.businessContext,
  };

  return {
    version: '1.0',
    generatedAt: new Date().toISOString(),
    task: input.task,
    project: input.project,
    history,
    activeWork: input.activeWork ?? [],
    guardrails,
    crossProjectImpact: input.crossProjectImpact ?? [],
    businessContext,
  };
}
