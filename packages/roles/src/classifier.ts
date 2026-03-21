import type { TaskClassification, TaskComplexity, TaskInput } from './types.js';

/** Keywords that indicate higher complexity */
const COMPLEX_KEYWORDS = [
  'architecture',
  'redesign',
  'migration',
  'refactor',
  'security',
  'authentication',
  'authorization',
  'integration',
  'database',
  'schema',
  'performance',
  'scalability',
] as const;

/** Keywords that indicate lower complexity */
const SIMPLE_KEYWORDS = [
  'typo',
  'rename',
  'update',
  'bump',
  'fix',
  'hotfix',
  'tweak',
  'cleanup',
] as const;

/** Keywords that suggest external research is needed */
const RESEARCH_KEYWORDS = [
  'library',
  'api',
  'sdk',
  'third-party',
  'external',
  'integrate',
  'oauth',
  'webhook',
] as const;

/**
 * Map a numeric score to a complexity level.
 */
function scoreToComplexity(score: number): TaskComplexity {
  if (score <= 0) return 'trivial';
  if (score <= 2) return 'simple';
  if (score <= 4) return 'moderate';
  if (score <= 6) return 'complex';
  return 'epic';
}

/**
 * Count how many keywords from a list appear in a text string.
 */
function countKeywordMatches(text: string, keywords: readonly string[]): number {
  return keywords.filter((k) => text.includes(k)).length;
}

/**
 * Classify a task's complexity to determine the appropriate role sequence.
 *
 * Scoring factors:
 * - Description length (longer = more complex)
 * - Number of files in scope
 * - Presence of complexity keywords
 * - Presence of simplicity keywords (reduces score)
 * - Tags (epic, complex, simple)
 * - Priority level
 */
export function classifyTask(task: TaskInput): TaskClassification {
  let score = 0;

  const descLength = (task.description ?? '').length;
  if (descLength > 2000) score += 3;
  else if (descLength > 500) score += 2;
  else if (descLength > 100) score += 1;

  const fileCount = task.fileScope?.length ?? 0;
  if (fileCount > 10) score += 3;
  else if (fileCount > 5) score += 2;
  else if (fileCount > 2) score += 1;

  const desc = `${task.title} ${task.description ?? ''}`.toLowerCase();

  const complexMatches = countKeywordMatches(desc, COMPLEX_KEYWORDS);
  if (complexMatches >= 3) score += 3;
  else if (complexMatches >= 1) score += 2;

  const simpleMatches = countKeywordMatches(desc, SIMPLE_KEYWORDS);
  if (simpleMatches >= 1) score -= 1;

  const tags = task.tags ?? [];
  if (tags.includes('epic')) score += 3;
  if (tags.includes('complex')) score += 2;
  if (tags.includes('simple')) score -= 1;

  if (task.priority === 'critical') score += 1;

  const complexity = scoreToComplexity(score);

  const researchMatches = countKeywordMatches(desc, RESEARCH_KEYWORDS);
  const requiresResearch = researchMatches > 0 || complexMatches > 0;

  return {
    complexity,
    estimatedFiles: fileCount > 0 ? fileCount : Math.max(1, score * 2),
    estimatedTokens: Math.max(2000, score * 5000),
    requiresResearch,
    requiresArchitecture: score >= 5,
    tags,
  };
}
