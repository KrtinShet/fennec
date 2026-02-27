/**
 * Complexity classifier for chat requests.
 *
 * Rule-based classification of user requests into 4 levels:
 * - TRIVIAL: Short, clear action items (create task directly)
 * - SIMPLE: Small feature with clear scope (idea + proposal, skip elaboration)
 * - STANDARD: Multi-feature or moderate complexity (full SDLC lifecycle)
 * - CRITICAL: Platform-level, breaking, or high-risk changes (full SDLC + human approval)
 */

export type ComplexityLevel = "trivial" | "simple" | "standard" | "critical";

export interface ClassificationInput {
  text: string;
  threadContext?: string;
}

export interface ClassificationResult {
  level: ComplexityLevel;
  confidence: number;
  reason: string;
}

/** Keywords that indicate trivial requests. */
const TRIVIAL_PATTERNS = [
  /^fix\s+(a\s+)?typo/i,
  /^update\s+(the\s+)?readme/i,
  /^add\s+(a\s+)?comment/i,
  /^rename\s/i,
  /^remove\s+(unused|dead)/i,
  /^bump\s+(version|dep)/i,
  /^change\s+\w+\s+to\s+/i,
];

/** Keywords that indicate critical requests. */
const CRITICAL_KEYWORDS = [
  "migration",
  "breaking change",
  "database schema",
  "authentication",
  "authorization",
  "security",
  "deploy",
  "infrastructure",
  "rewrite",
  "platform",
  "payment",
  "billing",
];

/** Keywords that indicate standard complexity. */
const STANDARD_KEYWORDS = [
  "feature",
  "integrate",
  "integration",
  "new api",
  "new endpoint",
  "multiple",
  "workflow",
  "design",
  "architect",
  "refactor the",
  "redesign",
];

/** Short messages (< N words) with clear action verbs are likely trivial. */
const SHORT_MESSAGE_THRESHOLD = 15;

/** Long messages (> N words) tend to be more complex. */
const LONG_MESSAGE_THRESHOLD = 100;

export function classifyComplexity(input: ClassificationInput): ClassificationResult {
  const text = input.text.toLowerCase().trim();
  const words = text.split(/\s+/);
  const wordCount = words.length;

  // Check for trivial patterns first
  for (const pattern of TRIVIAL_PATTERNS) {
    if (pattern.test(text)) {
      return { level: "trivial", confidence: 0.9, reason: "Matches trivial action pattern" };
    }
  }

  // Check for critical keywords
  const criticalHits = CRITICAL_KEYWORDS.filter((kw) => text.includes(kw));
  if (criticalHits.length >= 2) {
    return { level: "critical", confidence: 0.85, reason: `Multiple critical keywords: ${criticalHits.join(", ")}` };
  }
  if (criticalHits.length === 1 && wordCount > LONG_MESSAGE_THRESHOLD) {
    return { level: "critical", confidence: 0.7, reason: `Critical keyword "${criticalHits[0]}" with long description` };
  }

  // Check for standard keywords
  const standardHits = STANDARD_KEYWORDS.filter((kw) => text.includes(kw));
  if (standardHits.length >= 2) {
    return { level: "standard", confidence: 0.8, reason: `Multiple feature keywords: ${standardHits.join(", ")}` };
  }

  // Very short messages with action verbs are trivial
  if (wordCount <= SHORT_MESSAGE_THRESHOLD) {
    const startsWithAction = /^(fix|add|update|remove|change|rename|move|delete|bump)/.test(text);
    if (startsWithAction) {
      return { level: "trivial", confidence: 0.75, reason: "Short actionable request" };
    }
    return { level: "simple", confidence: 0.65, reason: "Short request" };
  }

  // Long messages are at least standard
  if (wordCount > LONG_MESSAGE_THRESHOLD) {
    if (criticalHits.length > 0) {
      return { level: "critical", confidence: 0.65, reason: "Long description with critical indicators" };
    }
    return { level: "standard", confidence: 0.7, reason: "Long, detailed request" };
  }

  // Medium-length messages with standard keywords
  if (standardHits.length > 0) {
    return { level: "standard", confidence: 0.65, reason: `Feature keyword: ${standardHits[0]}` };
  }

  // Default: simple
  return { level: "simple", confidence: 0.5, reason: "Default classification" };
}

/** Map complexity level to workflow type for the SDLC engine. */
export function complexityToWorkflowType(level: ComplexityLevel): "full" | "light" {
  switch (level) {
    case "trivial":
    case "simple":
      return "light";
    case "standard":
    case "critical":
      return "full";
  }
}

/** Get depth-specific system prompt additions. */
export function getDepthPrompt(level: ComplexityLevel): string {
  switch (level) {
    case "trivial":
      return "This is a TRIVIAL request. Create a task directly for this request. Skip the idea/elaboration/proposal process.";
    case "simple":
      return "This is a SIMPLE request. Create an idea and proposal, then create tasks. Skip the elaboration step.";
    case "standard":
      return "This is a STANDARD request. Walk through the full SDLC: create an idea, elaborate with questions, create a proposal, then create tasks.";
    case "critical":
      return "This is a CRITICAL request. Walk through the full SDLC carefully. Pause after each stage (idea, elaboration, proposal) and wait for human approval before proceeding to the next stage.";
  }
}
