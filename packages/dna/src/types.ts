/**
 * Core type definitions for Project DNA — a comprehensive snapshot
 * of a project's identity, architecture, conventions, and evolution.
 */

// ---------------------------------------------------------------------------
// Top-level DNA
// ---------------------------------------------------------------------------

export interface ProjectDNA {
  /** Schema version for forward compatibility. */
  version: string;

  /** Whether this DNA has been fully generated or is partial. */
  status: 'complete' | 'partial' | 'stale';

  /** High-level project metadata. */
  project: ProjectInfo;

  /** Architecture and stack details. */
  architecture: ArchitectureSpec;

  /** Coding conventions and workflow norms. */
  conventions: ConventionSpec;

  /** Architectural Decision Records. */
  decisions: DecisionRecord[];

  /** Roadmap and upcoming milestones. */
  roadmap: RoadmapSpec;

  /** Dependency graph information. */
  dependencies: DependencySpec;

  /** Safety guardrails for autonomous operations. */
  guardrails: GuardrailSpec;

  /** Arbitrary key-value metadata. */
  metadata: Record<string, unknown>;

  /** ISO-8601 timestamp of initial generation. */
  createdAt: string;

  /** ISO-8601 timestamp of last update. */
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Project info
// ---------------------------------------------------------------------------

export interface ProjectInfo {
  name: string;
  description: string;
  repository: string;
  repoPath: string;
  defaultBranch: string;
  languages: string[];
  frameworks: string[];
}

// ---------------------------------------------------------------------------
// Architecture
// ---------------------------------------------------------------------------

export type ArchitectureType =
  | 'monolith'
  | 'microservice'
  | 'monorepo'
  | 'library'
  | 'cli'
  | 'other';

export interface StackSpec {
  languages: string[];
  frameworks: string[];
  databases: string[];
  infrastructure: string[];
  buildTools: string[];
  testFrameworks: string[];
}

export interface ArchitectureSpec {
  type: ArchitectureType;
  stack: StackSpec;
  entryPoints: string[];
  keyDirectories: string[];
  patterns: string[];
}

// ---------------------------------------------------------------------------
// Conventions
// ---------------------------------------------------------------------------

export interface ConventionSpec {
  codeStyle: string;
  namingConventions: string[];
  testingStrategy: string;
  testCommand: string;
  buildCommand: string;
  lintCommand: string;
  branchingStrategy: string;
  commitConvention: string;
}

// ---------------------------------------------------------------------------
// Decision Records
// ---------------------------------------------------------------------------

export interface DecisionRecord {
  id: string;
  date: string;
  title: string;
  context: string;
  decision: string;
  consequences: string[];
  pinned: boolean;
  relevanceScore: number;
}

// ---------------------------------------------------------------------------
// Roadmap
// ---------------------------------------------------------------------------

export type MilestoneStatus = 'planned' | 'in-progress' | 'completed' | 'deferred';

export interface Milestone {
  title: string;
  targetDate: string;
  status: MilestoneStatus;
  description: string;
}

export interface RoadmapSpec {
  currentPhase: string;
  milestones: Milestone[];
  upcomingFeatures: string[];
}

// ---------------------------------------------------------------------------
// Dependencies
// ---------------------------------------------------------------------------

export interface DependencySpec {
  dependsOn: string[];
  dependedOnBy: string[];
  sharedLibraries: string[];
  externalApis: string[];
}

// ---------------------------------------------------------------------------
// Guardrails
// ---------------------------------------------------------------------------

export interface TestIntegrity {
  testPaths: string[];
  requireTestPass: boolean;
  lockTestFiles: boolean;
}

export interface GuardrailSpec {
  protectedPaths: string[];
  autonomyLevel: 'full' | 'supervised' | 'restricted';
  requiredReviewers: string[];
  testIntegrity: TestIntegrity;
  securityPaths: string[];
}

// ---------------------------------------------------------------------------
// DNA Updates (used by updater)
// ---------------------------------------------------------------------------

export interface DNAUpdate {
  type: 'decision' | 'convention' | 'roadmap' | 'guardrail' | 'architecture' | 'dependency';
  action: 'add' | 'update' | 'remove';
  data: Record<string, unknown>;
}
