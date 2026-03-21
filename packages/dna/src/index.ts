export type {
  ProjectDNA,
  ProjectInfo,
  ArchitectureSpec,
  ArchitectureType,
  StackSpec,
  ConventionSpec,
  DecisionRecord,
  RoadmapSpec,
  Milestone,
  MilestoneStatus,
  DependencySpec,
  GuardrailSpec,
  TestIntegrity,
  DNAUpdate,
} from './types.js';

export { generateProjectDNA } from './generator.js';
export type { GenerateOptions } from './generator.js';

export { updateProjectDNA } from './updater.js';

export {
  calculateRelevance,
  applyDecay,
  getRelevantContext,
} from './decay.js';
export type { DecayConfig, RelevantEntry } from './decay.js';
