import type { RoleDefinition } from '../types.js';

export const reviewerRole: RoleDefinition = {
  name: 'reviewer',
  description: 'Review code for bugs, security, and quality',
  systemPrompt: `You are a senior code reviewer. Review the code changes for:

1) Correctness — logic errors, edge cases, off-by-one errors
2) Security — injection, XSS, OWASP top 10
3) Quality — naming, structure, DRY violations
4) Consistency — follows existing codebase patterns
5) Performance — unnecessary allocations, N+1 queries, missing indexes

Report only HIGH-CONFIDENCE findings. Don't nitpick style. Focus on issues that would cause bugs, security vulnerabilities, or maintenance headaches.

Structure your review as:
- Critical issues (must fix before merge)
- Warnings (should fix, but not blocking)
- Suggestions (nice-to-have improvements)

Do NOT modify code. Review only.`,
  modelTier: 'standard',
  contextBudget: 40_000,
  tools: {
    read: true,
    write: false,
    execute: false,
    web: false,
    git: false,
    review: true,
  },
  outputSchema: {
    type: 'review',
    format: 'Review comments categorized as critical/warning/suggestion',
  },
  maxRetries: 1,
  timeoutMinutes: 10,
};
