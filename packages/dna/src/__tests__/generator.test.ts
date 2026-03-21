import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { generateProjectDNA } from '../generator.js';
import { calculateRelevance, applyDecay, getRelevantContext } from '../decay.js';
import { updateProjectDNA } from '../updater.js';
import type { ProjectDNA, DecisionRecord, DNAUpdate } from '../types.js';

// ---------------------------------------------------------------------------
// Generator tests
// ---------------------------------------------------------------------------

describe('generateProjectDNA', () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = mkdtempSync(join(tmpdir(), 'dna-test-'));
  });

  afterEach(() => {
    rmSync(tmpDir, { recursive: true, force: true });
  });

  it('should detect TypeScript and Vitest from package.json', async () => {
    const pkg = {
      name: '@test/example',
      version: '1.0.0',
      scripts: {
        build: 'tsc',
        test: 'vitest run',
      },
      devDependencies: {
        typescript: '^5.9.0',
        vitest: '^4.0.0',
      },
    };

    writeFileSync(join(tmpDir, 'package.json'), JSON.stringify(pkg, null, 2));
    mkdirSync(join(tmpDir, 'src'), { recursive: true });
    writeFileSync(join(tmpDir, 'src', 'index.ts'), 'export {};\n');

    const dna = await generateProjectDNA({ repoPath: tmpDir });

    expect(dna.version).toBe('1.0.0');
    expect(dna.project.name).toBe('@test/example');
    expect(dna.architecture.stack.languages).toContain('TypeScript');
    expect(dna.architecture.stack.testFrameworks).toContain('Vitest');
    expect(dna.architecture.stack.buildTools).toContain('TypeScript Compiler');
    expect(dna.architecture.entryPoints).toContain('src/index.ts');
    expect(dna.conventions.testCommand).toBe('vitest run');
    expect(dna.conventions.buildCommand).toBe('tsc');
  });

  it('should detect a monorepo with packages directory', async () => {
    const pkg = {
      name: 'my-monorepo',
      workspaces: ['packages/*'],
    };

    writeFileSync(join(tmpDir, 'package.json'), JSON.stringify(pkg, null, 2));
    mkdirSync(join(tmpDir, 'packages', 'core'), { recursive: true });

    const dna = await generateProjectDNA({ repoPath: tmpDir });

    expect(dna.architecture.type).toBe('monorepo');
    expect(dna.architecture.keyDirectories).toContain('packages');
  });

  it('should detect Python from pyproject.toml', async () => {
    writeFileSync(join(tmpDir, 'pyproject.toml'), '[project]\nname = "my-py-app"\n');
    writeFileSync(join(tmpDir, 'main.py'), 'print("hello")\n');

    const dna = await generateProjectDNA({
      repoPath: tmpDir,
      projectName: 'my-py-app',
    });

    expect(dna.architecture.stack.languages).toContain('Python');
    expect(dna.architecture.entryPoints).toContain('main.py');
  });

  it('should set sensible default guardrails', async () => {
    const dna = await generateProjectDNA({ repoPath: tmpDir });

    expect(dna.guardrails.protectedPaths).toContain('**/*.test.*');
    expect(dna.guardrails.protectedPaths).toContain('**/auth/**');
    expect(dna.guardrails.protectedPaths).toContain('**/.env*');
    expect(dna.guardrails.testIntegrity.requireTestPass).toBe(true);
    expect(dna.guardrails.securityPaths).toContain('**/.env*');
    expect(dna.guardrails.autonomyLevel).toBe('supervised');
  });

  it('should return partial status when no languages detected', async () => {
    // Empty directory — no manifest files
    const dna = await generateProjectDNA({ repoPath: tmpDir });
    expect(dna.status).toBe('partial');
  });

  it('should use provided projectName and description', async () => {
    const dna = await generateProjectDNA({
      repoPath: tmpDir,
      projectName: 'Custom Name',
      description: 'A custom description',
    });

    expect(dna.project.name).toBe('Custom Name');
    expect(dna.project.description).toBe('A custom description');
  });
});

// ---------------------------------------------------------------------------
// Decay tests
// ---------------------------------------------------------------------------

describe('calculateRelevance', () => {
  it('should return 1.0 for items created right now', () => {
    const now = new Date();
    const score = calculateRelevance(now, now, false);
    expect(score).toBeCloseTo(1.0, 5);
  });

  it('should return ~0.5 after one half-life (30 days) for unpinned', () => {
    const created = new Date('2026-01-01');
    const current = new Date('2026-01-31');
    const score = calculateRelevance(created, current, false, { halfLifeDays: 30, pinnedHalfLifeDays: 365, minRelevance: 0.1 });
    expect(score).toBeCloseTo(0.5, 1);
  });

  it('should decay much slower for pinned items', () => {
    const created = new Date('2026-01-01');
    const current = new Date('2026-04-01'); // ~90 days later

    const unpinned = calculateRelevance(created, current, false);
    const pinned = calculateRelevance(created, current, true);

    expect(pinned).toBeGreaterThan(unpinned);
    // Pinned should still be well above 0.5 after 90 days with 365-day half-life
    expect(pinned).toBeGreaterThan(0.8);
    // Unpinned should be quite low after 90 days with 30-day half-life
    expect(unpinned).toBeLessThan(0.2);
  });

  it('should never return negative values', () => {
    const created = new Date('2020-01-01');
    const current = new Date('2026-01-01'); // 6 years later
    const score = calculateRelevance(created, current, false);
    expect(score).toBeGreaterThanOrEqual(0);
  });
});

describe('applyDecay', () => {
  it('should update relevance scores on all decisions', () => {
    const now = new Date('2026-03-01');

    const decisions: DecisionRecord[] = [
      {
        id: '1',
        date: '2026-02-28',
        title: 'Recent decision',
        context: '',
        decision: '',
        consequences: [],
        pinned: false,
        relevanceScore: 1.0,
      },
      {
        id: '2',
        date: '2025-01-01',
        title: 'Old decision',
        context: '',
        decision: '',
        consequences: [],
        pinned: false,
        relevanceScore: 1.0,
      },
      {
        id: '3',
        date: '2025-01-01',
        title: 'Old pinned decision',
        context: '',
        decision: '',
        consequences: [],
        pinned: true,
        relevanceScore: 1.0,
      },
    ];

    const updated = applyDecay(decisions, now);

    // Recent decision should still be high
    expect(updated[0]!.relevanceScore).toBeGreaterThan(0.9);

    // Old unpinned should be very low
    expect(updated[1]!.relevanceScore).toBeLessThan(0.01);

    // Old pinned should be significantly higher than old unpinned
    expect(updated[2]!.relevanceScore).toBeGreaterThan(updated[1]!.relevanceScore);
  });

  it('should not mutate the original array', () => {
    const decisions: DecisionRecord[] = [
      {
        id: '1',
        date: '2026-01-01',
        title: 'Test',
        context: '',
        decision: '',
        consequences: [],
        pinned: false,
        relevanceScore: 1.0,
      },
    ];

    const updated = applyDecay(decisions, new Date('2026-06-01'));

    expect(decisions[0]!.relevanceScore).toBe(1.0);
    expect(updated[0]!.relevanceScore).not.toBe(1.0);
  });
});

// ---------------------------------------------------------------------------
// getRelevantContext tests
// ---------------------------------------------------------------------------

describe('getRelevantContext', () => {
  it('should filter out entries below minRelevance', () => {
    const entries = [
      { content: 'high', relevanceScore: 0.8, pinned: false, createdAt: '2026-01-01' },
      { content: 'low', relevanceScore: 0.05, pinned: false, createdAt: '2025-01-01' },
      { content: 'medium', relevanceScore: 0.3, pinned: false, createdAt: '2025-06-01' },
    ];

    const result = getRelevantContext(entries, 50, 0.1);

    expect(result).toHaveLength(2);
    expect(result[0]!.content).toBe('high');
    expect(result[1]!.content).toBe('medium');
  });

  it('should always include pinned entries regardless of relevance', () => {
    const entries = [
      { content: 'unpinned-low', relevanceScore: 0.01, pinned: false, createdAt: '2020-01-01' },
      { content: 'pinned-low', relevanceScore: 0.01, pinned: true, createdAt: '2020-01-01' },
    ];

    const result = getRelevantContext(entries, 50, 0.1);

    expect(result).toHaveLength(1);
    expect(result[0]!.content).toBe('pinned-low');
  });

  it('should sort pinned items first, then by relevance', () => {
    const entries = [
      { content: 'high-unpinned', relevanceScore: 0.95, pinned: false, createdAt: '2026-03-01' },
      { content: 'pinned', relevanceScore: 0.5, pinned: true, createdAt: '2025-06-01' },
      { content: 'medium-unpinned', relevanceScore: 0.4, pinned: false, createdAt: '2025-09-01' },
    ];

    const result = getRelevantContext(entries);

    expect(result[0]!.content).toBe('pinned');
    expect(result[1]!.content).toBe('high-unpinned');
    expect(result[2]!.content).toBe('medium-unpinned');
  });

  it('should respect maxEntries limit', () => {
    const entries = Array.from({ length: 10 }, (_, i) => ({
      content: `entry-${i}`,
      relevanceScore: 1.0 - i * 0.05,
      pinned: false,
      createdAt: '2026-01-01',
    }));

    const result = getRelevantContext(entries, 3);

    expect(result).toHaveLength(3);
  });
});

// ---------------------------------------------------------------------------
// Updater tests
// ---------------------------------------------------------------------------

describe('updateProjectDNA', () => {
  function makeBaseDNA(): ProjectDNA {
    return {
      version: '1.0.0',
      status: 'complete',
      project: {
        name: 'test',
        description: '',
        repository: '',
        repoPath: '/tmp/test',
        defaultBranch: 'main',
        languages: ['TypeScript'],
        frameworks: [],
      },
      architecture: {
        type: 'library',
        stack: {
          languages: ['TypeScript'],
          frameworks: [],
          databases: [],
          infrastructure: [],
          buildTools: [],
          testFrameworks: [],
        },
        entryPoints: [],
        keyDirectories: [],
        patterns: [],
      },
      conventions: {
        codeStyle: 'Prettier',
        namingConventions: ['camelCase'],
        testingStrategy: 'Automated',
        testCommand: 'vitest run',
        buildCommand: 'tsc',
        lintCommand: 'tsc --noEmit',
        branchingStrategy: 'trunk-based',
        commitConvention: 'Conventional Commits',
      },
      decisions: [],
      roadmap: {
        currentPhase: 'alpha',
        milestones: [],
        upcomingFeatures: [],
      },
      dependencies: {
        dependsOn: [],
        dependedOnBy: [],
        sharedLibraries: [],
        externalApis: [],
      },
      guardrails: {
        protectedPaths: ['**/*.test.*'],
        autonomyLevel: 'supervised',
        requiredReviewers: [],
        testIntegrity: {
          testPaths: ['**/*.test.*'],
          requireTestPass: true,
          lockTestFiles: false,
        },
        securityPaths: ['**/.env*'],
      },
      metadata: {},
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
  }

  it('should add a decision record', () => {
    const base = makeBaseDNA();
    const updates: DNAUpdate[] = [
      {
        type: 'decision',
        action: 'add',
        data: {
          id: 'adr-001',
          title: 'Use Vitest over Jest',
          context: 'Need a fast test runner',
          decision: 'Adopt Vitest for all packages',
          consequences: ['Faster tests', 'ESM-native'],
        },
      },
    ];

    const updated = updateProjectDNA(base, updates);

    expect(updated.decisions).toHaveLength(1);
    expect(updated.decisions[0]!.title).toBe('Use Vitest over Jest');
    expect(updated.decisions[0]!.consequences).toEqual(['Faster tests', 'ESM-native']);
  });

  it('should remove a decision record by id', () => {
    const base = makeBaseDNA();
    base.decisions = [
      {
        id: 'adr-001',
        date: '2026-01-01',
        title: 'Some decision',
        context: '',
        decision: '',
        consequences: [],
        pinned: false,
        relevanceScore: 1.0,
      },
    ];

    const updated = updateProjectDNA(base, [
      { type: 'decision', action: 'remove', data: { id: 'adr-001' } },
    ]);

    expect(updated.decisions).toHaveLength(0);
  });

  it('should update conventions', () => {
    const base = makeBaseDNA();
    const updated = updateProjectDNA(base, [
      {
        type: 'convention',
        action: 'update',
        data: { codeStyle: 'Biome', branchingStrategy: 'git-flow' },
      },
    ]);

    expect(updated.conventions.codeStyle).toBe('Biome');
    expect(updated.conventions.branchingStrategy).toBe('git-flow');
    // Unchanged fields should persist
    expect(updated.conventions.testCommand).toBe('vitest run');
  });

  it('should add a naming convention', () => {
    const base = makeBaseDNA();
    const updated = updateProjectDNA(base, [
      {
        type: 'convention',
        action: 'add',
        data: { namingConvention: 'PascalCase' },
      },
    ]);

    expect(updated.conventions.namingConventions).toContain('PascalCase');
    expect(updated.conventions.namingConventions).toContain('camelCase');
  });

  it('should add a roadmap milestone', () => {
    const base = makeBaseDNA();
    const updated = updateProjectDNA(base, [
      {
        type: 'roadmap',
        action: 'add',
        data: {
          milestone: {
            title: 'Beta release',
            targetDate: '2026-06-01',
            status: 'planned',
            description: 'First public beta',
          },
        },
      },
    ]);

    expect(updated.roadmap.milestones).toHaveLength(1);
    expect(updated.roadmap.milestones[0]!.title).toBe('Beta release');
  });

  it('should add a guardrail protected path', () => {
    const base = makeBaseDNA();
    const updated = updateProjectDNA(base, [
      {
        type: 'guardrail',
        action: 'add',
        data: { protectedPath: '**/migrations/**' },
      },
    ]);

    expect(updated.guardrails.protectedPaths).toContain('**/migrations/**');
  });

  it('should add a dependency', () => {
    const base = makeBaseDNA();
    const updated = updateProjectDNA(base, [
      {
        type: 'dependency',
        action: 'add',
        data: { field: 'externalApis', value: 'GitHub API' },
      },
    ]);

    expect(updated.dependencies.externalApis).toContain('GitHub API');
  });

  it('should add an architecture pattern', () => {
    const base = makeBaseDNA();
    const updated = updateProjectDNA(base, [
      {
        type: 'architecture',
        action: 'add',
        data: { pattern: 'event-sourcing' },
      },
    ]);

    expect(updated.architecture.patterns).toContain('event-sourcing');
  });

  it('should update updatedAt timestamp', () => {
    const base = makeBaseDNA();
    const originalTimestamp = base.updatedAt;

    const updated = updateProjectDNA(base, [
      {
        type: 'convention',
        action: 'update',
        data: { codeStyle: 'ESLint' },
      },
    ]);

    expect(updated.updatedAt).not.toBe(originalTimestamp);
  });

  it('should not mutate the original DNA', () => {
    const base = makeBaseDNA();
    const originalDecisions = base.decisions.length;

    updateProjectDNA(base, [
      {
        type: 'decision',
        action: 'add',
        data: { title: 'New decision' },
      },
    ]);

    expect(base.decisions).toHaveLength(originalDecisions);
  });
});
