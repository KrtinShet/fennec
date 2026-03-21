import { describe, it, expect } from 'vitest';
import { buildAutoDevContext } from '../builder.js';
import type { ContextBuilderInput } from '../builder.js';
import type { AutoDevContext } from '../types.js';
import { toClaudeCodeFormat } from '../adapters/claude-code.js';
import { toCodexFormat } from '../adapters/codex.js';
import { toGenericFormat } from '../adapters/generic.js';
import { adaptContext } from '../adapters/index.js';

function createMockInput(overrides?: Partial<ContextBuilderInput>): ContextBuilderInput {
  return {
    task: {
      id: 'TASK-42',
      title: 'Add user authentication',
      description: 'Implement JWT-based authentication for the API layer.',
      type: 'feature',
      priority: 'high',
      acceptanceCriteria: [
        'Users can sign up with email and password',
        'JWT tokens are issued on login',
        'Protected routes reject unauthenticated requests',
      ],
      feedbackSource: 'customer-request',
      relatedTasks: ['TASK-40', 'TASK-41'],
    },
    project: {
      name: 'fennec-api',
      description: 'Backend API for the Fennec platform',
      repoPath: '/home/dev/fennec-api',
      defaultBranch: 'main',
      architecture: {
        style: 'monorepo',
        languages: ['TypeScript'],
        frameworks: ['Node.js', 'Express'],
        keyDirectories: {
          'src/routes': 'API route handlers',
          'src/services': 'Business logic',
          'src/models': 'Data models',
        },
      },
      conventions: [
        {
          name: 'Naming',
          description: 'Use camelCase for variables, PascalCase for types.',
          examples: ['const userName = ...', 'interface UserProfile { ... }'],
        },
      ],
      relevantDecisions: [
        {
          id: 'ADR-003',
          title: 'Use JWT for authentication',
          summary: 'Chose JWT over sessions for stateless auth.',
          date: '2026-01-15',
        },
      ],
    },
    ...overrides,
  };
}

describe('buildAutoDevContext', () => {
  it('produces a valid AutoDevContext with required fields', () => {
    const input = createMockInput();
    const ctx = buildAutoDevContext(input);

    expect(ctx.version).toBe('1.0');
    expect(ctx.generatedAt).toBeTruthy();
    expect(ctx.task.id).toBe('TASK-42');
    expect(ctx.project.name).toBe('fennec-api');
    expect(ctx.history.recentChanges).toEqual([]);
    expect(ctx.activeWork).toEqual([]);
    expect(ctx.guardrails.maxFilesChanged).toBe(50);
    expect(ctx.crossProjectImpact).toEqual([]);
    expect(ctx.businessContext.impactLevel).toBe('medium');
  });

  it('merges provided history with defaults', () => {
    const input = createMockInput({
      history: {
        recentChanges: [
          {
            commitHash: 'abc1234567890',
            message: 'Add login endpoint',
            author: 'dev',
            date: '2026-03-20',
            filesChanged: ['src/routes/auth.ts'],
          },
        ],
      },
    });
    const ctx = buildAutoDevContext(input);

    expect(ctx.history.recentChanges).toHaveLength(1);
    expect(ctx.history.previousSessions).toEqual([]);
    expect(ctx.history.relatedKnowledge).toEqual([]);
  });

  it('includes active work when provided', () => {
    const input = createMockInput({
      activeWork: [
        {
          taskId: 'TASK-50',
          taskTitle: 'Refactor DB layer',
          assignedTo: 'alice',
          branch: 'feat/db-refactor',
          status: 'in-progress',
          filesBeingModified: ['src/models/user.ts'],
          conflictRisk: 'high',
        },
      ],
    });
    const ctx = buildAutoDevContext(input);

    expect(ctx.activeWork).toHaveLength(1);
    expect(ctx.activeWork[0]?.taskId).toBe('TASK-50');
    expect(ctx.activeWork[0]?.conflictRisk).toBe('high');
  });

  it('merges guardrails with defaults', () => {
    const input = createMockInput({
      guardrails: {
        protectedPaths: ['package-lock.json'],
        maxFilesChanged: 10,
      },
    });
    const ctx = buildAutoDevContext(input);

    expect(ctx.guardrails.protectedPaths).toEqual(['package-lock.json']);
    expect(ctx.guardrails.maxFilesChanged).toBe(10);
    expect(ctx.guardrails.forbiddenPaths).toEqual([]);
    expect(ctx.guardrails.requiredChecks).toEqual([]);
    expect(ctx.guardrails.agentInstructions).toEqual([]);
  });

  it('merges business context with defaults', () => {
    const input = createMockInput({
      businessContext: {
        businessReason: 'Compliance requirement',
        impactLevel: 'critical',
      },
    });
    const ctx = buildAutoDevContext(input);

    expect(ctx.businessContext.businessReason).toBe('Compliance requirement');
    expect(ctx.businessContext.impactLevel).toBe('critical');
    expect(ctx.businessContext.customerFeedback).toBe('');
    expect(ctx.businessContext.deadline).toBe('');
  });

  it('sets generatedAt to a valid ISO string', () => {
    const before = new Date().toISOString();
    const ctx = buildAutoDevContext(createMockInput());
    const after = new Date().toISOString();

    expect(ctx.generatedAt >= before).toBe(true);
    expect(ctx.generatedAt <= after).toBe(true);
  });
});

function createFullContext(): AutoDevContext {
  return buildAutoDevContext({
    ...createMockInput(),
    activeWork: [
      {
        taskId: 'TASK-50',
        taskTitle: 'Refactor DB layer',
        assignedTo: 'alice',
        branch: 'feat/db-refactor',
        status: 'in-progress',
        filesBeingModified: ['src/models/user.ts'],
        conflictRisk: 'medium',
      },
    ],
    guardrails: {
      protectedPaths: ['package-lock.json'],
      forbiddenPaths: ['.env'],
      requiredChecks: ['npm test', 'npm run lint'],
      maxFilesChanged: 20,
      agentInstructions: ['Do not modify migration files'],
    },
    crossProjectImpact: [
      {
        projectName: 'fennec-web',
        dependencyType: 'downstream',
        affectedPaths: ['src/api/client.ts'],
        impact: 'API contract changes require client updates',
        recommendation: 'Coordinate with frontend team',
      },
    ],
    businessContext: {
      businessReason: 'SOC2 compliance',
      customerFeedback: 'Enterprise customers require SSO',
      impactLevel: 'critical',
      deadline: '2026-04-01',
    },
  });
}

describe('toClaudeCodeFormat', () => {
  it('produces markdown with expected sections', () => {
    const ctx = createFullContext();
    const output = toClaudeCodeFormat(ctx);

    expect(output).toContain('# fennec-api');
    expect(output).toContain('## Current Task');
    expect(output).toContain('**Add user authentication** (TASK-42)');
    expect(output).toContain('## Architecture');
    expect(output).toContain('## Conventions');
    expect(output).toContain('## Guardrails');
    expect(output).toContain('## Active Work (Conflict Awareness)');
    expect(output).toContain('## Relevant Decisions');
    expect(output).toContain('## Business Context');
  });

  it('includes acceptance criteria as checkboxes', () => {
    const ctx = createFullContext();
    const output = toClaudeCodeFormat(ctx);

    expect(output).toContain('- [ ] Users can sign up with email and password');
    expect(output).toContain('- [ ] JWT tokens are issued on login');
  });

  it('includes guardrail details', () => {
    const ctx = createFullContext();
    const output = toClaudeCodeFormat(ctx);

    expect(output).toContain('`package-lock.json`');
    expect(output).toContain('`.env`');
    expect(output).toContain('npm test');
    expect(output).toContain('Do not modify migration files');
    expect(output).toContain('**Max files changed:** 20');
  });
});

describe('toCodexFormat', () => {
  it('produces markdown with Codex-specific sections', () => {
    const ctx = createFullContext();
    const output = toCodexFormat(ctx);

    expect(output).toContain('# Codex Instructions');
    expect(output).toContain('## Project');
    expect(output).toContain('## Task');
    expect(output).toContain('## Architecture');
    expect(output).toContain('## Rules');
    expect(output).toContain('## Constraints');
    expect(output).toContain('## Active Work');
    expect(output).toContain('## Cross-Project Impact');
    expect(output).toContain('## Context');
  });

  it('includes task details', () => {
    const ctx = createFullContext();
    const output = toCodexFormat(ctx);

    expect(output).toContain('ID: TASK-42');
    expect(output).toContain('Title: Add user authentication');
    expect(output).toContain('Type: feature');
    expect(output).toContain('Priority: high');
  });

  it('includes constraint details', () => {
    const ctx = createFullContext();
    const output = toCodexFormat(ctx);

    expect(output).toContain('Do not modify these paths:');
    expect(output).toContain('package-lock.json');
    expect(output).toContain('Maximum files to change: 20');
  });
});

describe('toGenericFormat', () => {
  it('produces markdown with standard sections', () => {
    const ctx = createFullContext();
    const output = toGenericFormat(ctx);

    expect(output).toContain('# Development Context');
    expect(output).toContain('## Project Overview');
    expect(output).toContain('## Task');
    expect(output).toContain('## Conventions');
    expect(output).toContain('## Guardrails');
    expect(output).toContain('## Active Work');
    expect(output).toContain('## Cross-Project Impact');
    expect(output).toContain('## Business Context');
    expect(output).toContain('## Relevant Decisions');
  });

  it('includes project details', () => {
    const ctx = createFullContext();
    const output = toGenericFormat(ctx);

    expect(output).toContain('**fennec-api**');
    expect(output).toContain('Repository: /home/dev/fennec-api');
    expect(output).toContain('Default branch: main');
  });

  it('includes generated timestamp', () => {
    const ctx = createFullContext();
    const output = toGenericFormat(ctx);

    expect(output).toContain(`Generated: ${ctx.generatedAt}`);
  });
});

describe('adaptContext', () => {
  it('delegates to claude-code adapter', () => {
    const ctx = createFullContext();
    const output = adaptContext(ctx, 'claude-code');

    expect(output).toContain('# fennec-api');
    expect(output).toContain('## Current Task');
  });

  it('delegates to codex adapter', () => {
    const ctx = createFullContext();
    const output = adaptContext(ctx, 'codex');

    expect(output).toContain('# Codex Instructions');
  });

  it('delegates to generic adapter', () => {
    const ctx = createFullContext();
    const output = adaptContext(ctx, 'generic');

    expect(output).toContain('# Development Context');
  });
});
