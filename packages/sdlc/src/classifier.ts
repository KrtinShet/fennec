import type { WorkflowType, WorkflowClassificationInput } from "./types.js";

/** Tags that indicate a lightweight workflow. */
const LIGHT_TAGS = new Set([
  "bug",
  "bugfix",
  "hotfix",
  "fix",
  "typo",
  "chore",
  "patch",
  "refactor",
  "docs",
  "style",
  "ci",
  "test",
]);

/** Tags that force a full workflow. */
const FULL_TAGS = new Set([
  "feature",
  "epic",
  "rfc",
  "architecture",
  "design",
  "migration",
  "breaking",
]);

/** Complexity threshold: at or above this triggers full workflow. */
const COMPLEXITY_THRESHOLD = 3;

/** Description length (chars) above which full workflow is recommended. */
const DESCRIPTION_LENGTH_THRESHOLD = 500;

/**
 * Determines the appropriate workflow type based on task characteristics.
 *
 * Full workflow (AI-DLC): Idea → Elaboration → Proposal → Task → Execute → Verify
 * Light workflow: Task → Execute → Verify
 */
export function classifyWorkflow(
  input: WorkflowClassificationInput,
): WorkflowType {
  const lowerTags = input.tags.map((t) => t.toLowerCase());

  // Explicit tag overrides
  if (lowerTags.some((t) => FULL_TAGS.has(t))) return "full";
  if (lowerTags.some((t) => LIGHT_TAGS.has(t))) return "light";

  // High complexity → full workflow
  if (input.complexity !== undefined && input.complexity >= COMPLEXITY_THRESHOLD) {
    return "full";
  }

  // High priority + long description → full workflow
  if (
    input.priority === "high" &&
    input.description.length > DESCRIPTION_LENGTH_THRESHOLD
  ) {
    return "full";
  }

  // Long description alone is a signal
  if (input.description.length > DESCRIPTION_LENGTH_THRESHOLD * 2) {
    return "full";
  }

  // Default: light workflow for everything else
  return "light";
}
