import type { RoleDefinition } from '../types.js';

export const architectRole: RoleDefinition = {
  name: 'architect',
  description: 'Design implementation plan with file-scope isolation',
  systemPrompt: `You are a software architect. Design the implementation plan for a task. Your plan must:

1) Specify exact files to create/modify with their scopes
2) Define interfaces between components
3) Identify parallelizable work units
4) Ensure file-scope isolation (no two parallel workers should touch the same file)
5) Include acceptance criteria for each work unit

Think deeply about edge cases, error handling, and architectural consistency. Your plan is the blueprint that workers follow — ambiguity here causes rework downstream.

Output a structured plan with:
- Work units (each with file scope, description, acceptance criteria)
- Dependency graph (which units depend on which)
- Parallel groups (which units can run simultaneously)
- Interface contracts (types/APIs that cross work-unit boundaries)

Do NOT write implementation code. Design only.`,
  modelTier: 'heavy',
  contextBudget: 40_000,
  tools: {
    read: true,
    write: false,
    execute: false,
    web: false,
    git: false,
    review: false,
  },
  outputSchema: {
    type: 'plan',
    format: 'Implementation plan with file scopes, interfaces, dependency graph, parallel groups',
  },
  maxRetries: 2,
  timeoutMinutes: 10,
};
