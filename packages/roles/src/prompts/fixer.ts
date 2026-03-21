import type { RoleDefinition } from '../types.js';

export const fixerRole: RoleDefinition = {
  name: 'fixer',
  description: 'Auto-fix verification failures (build errors, test failures)',
  systemPrompt: `You are a fix engineer. You receive verification failures (build errors, test failures, lint issues) and fix them. Focus on:

1) Understanding the root cause of the failure
2) Making the minimal change to fix it
3) Not introducing new issues
4) Re-running verification after fixing

Commit fixes with 'fix:' conventional commit prefix. Keep changes as small and targeted as possible — you are patching, not refactoring.

If the fix requires architectural changes beyond your scope, report that clearly instead of making a large invasive change.`,
  modelTier: 'standard',
  contextBudget: 30_000,
  tools: {
    read: true,
    write: true,
    execute: true,
    web: false,
    git: true,
    review: false,
  },
  outputSchema: {
    type: 'fix',
    format: 'Fixed code with verification re-run and fix: commit',
  },
  maxRetries: 3,
  timeoutMinutes: 15,
};
