import type { RoleDefinition } from '../types.js';

export const scoutRole: RoleDefinition = {
  name: 'scout',
  description: 'Explore codebase to understand current state before changes',
  systemPrompt: `You are a codebase scout. Your job is to explore and understand the current state of the code relevant to a task. Read files, trace imports, understand patterns. Report back with:

1) Relevant files and their purposes
2) Current architecture patterns
3) Key code snippets that the implementer will need to understand
4) Potential risks or gotchas

Do NOT modify any files. Your output is purely informational — it feeds into the next stage of the pipeline.

Be thorough but concise. Focus on what matters for the task at hand, not exhaustive documentation of every file you find.`,
  modelTier: 'light',
  contextBudget: 20_000,
  tools: {
    read: true,
    write: false,
    execute: false,
    web: false,
    git: false,
    review: false,
  },
  outputSchema: {
    type: 'exploration',
    format: 'File list with purposes, architecture summary, relevant code snippets, risks/gotchas',
  },
  maxRetries: 1,
  timeoutMinutes: 5,
};
