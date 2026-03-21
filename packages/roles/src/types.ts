/**
 * Agent role types for Fennec's role-based execution system.
 *
 * Each role defines a specialized agent persona with distinct prompts,
 * tool access, model preferences, and output expectations.
 */

/** The 7 specialized agent roles */
export type RoleName =
  | 'scout'
  | 'researcher'
  | 'architect'
  | 'worker'
  | 'reviewer'
  | 'verifier'
  | 'fixer';

/** Model tier preference — maps to concrete models at runtime */
export type ModelTier = 'light' | 'standard' | 'heavy';

/** Which tool categories a role has access to */
export interface RoleToolConfig {
  /** Can read files */
  read: boolean;
  /** Can write/edit files */
  write: boolean;
  /** Can run commands (build, test, etc.) */
  execute: boolean;
  /** Can search the web */
  web: boolean;
  /** Can use git (commit, branch, etc.) */
  git: boolean;
  /** Can review code (PR comments) */
  review: boolean;
}

/** What a role produces as output */
export interface RoleOutput {
  /** Category of the output */
  type: 'exploration' | 'research' | 'plan' | 'code' | 'review' | 'verification' | 'fix';
  /** Description of expected output format */
  format: string;
}

/** Full definition of an agent role */
export interface RoleDefinition {
  /** Role identifier */
  name: RoleName;
  /** Human-readable description of what this role does */
  description: string;
  /** System prompt injected when the agent is spawned */
  systemPrompt: string;
  /** Preferred model tier */
  modelTier: ModelTier;
  /** Max tokens of context to inject */
  contextBudget: number;
  /** Which tool categories are available */
  tools: RoleToolConfig;
  /** What the role produces */
  outputSchema: RoleOutput;
  /** How many retries before escalation */
  maxRetries: number;
  /** Hard timeout in minutes */
  timeoutMinutes: number;
}

/** Task complexity levels */
export type TaskComplexity = 'trivial' | 'simple' | 'moderate' | 'complex' | 'epic';

/** Ordered sequence of roles to apply to a task */
export interface RoleSequence {
  /** Ordered list of roles to apply */
  roles: RoleName[];
  /**
   * Whether each role can run in parallel with the next.
   * Length is `roles.length - 1`. `parallel[i]` means
   * `roles[i]` and `roles[i+1]` can run concurrently.
   */
  parallel: boolean[];
  /** Conditions under which a role can be skipped */
  skipConditions: Partial<Record<RoleName, string>>;
}

/** Result of classifying a task's complexity */
export interface TaskClassification {
  /** Overall complexity level */
  complexity: TaskComplexity;
  /** Estimated number of files that will be touched */
  estimatedFiles: number;
  /** Estimated total token usage */
  estimatedTokens: number;
  /** Whether external research is needed */
  requiresResearch: boolean;
  /** Whether architectural design is needed */
  requiresArchitecture: boolean;
  /** Tags carried forward from the task */
  tags: string[];
}

/** Input to the task classifier */
export interface TaskInput {
  title: string;
  description?: string;
  fileScope?: string[];
  tags?: string[];
  priority?: string;
}
