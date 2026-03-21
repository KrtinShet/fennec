import { describe, it, expect } from 'vitest';
import { routeTask, applySkipConditions } from '../router.js';
import type { TaskClassification, RoleSequence } from '../types.js';

function makeClassification(overrides: Partial<TaskClassification> = {}): TaskClassification {
  return {
    complexity: 'moderate',
    estimatedFiles: 3,
    estimatedTokens: 10000,
    requiresResearch: false,
    requiresArchitecture: false,
    tags: [],
    ...overrides,
  };
}

describe('Task Router', () => {
  describe('routeTask', () => {
    it('should route trivial tasks to worker + verifier', () => {
      const seq = routeTask(makeClassification({ complexity: 'trivial' }));
      expect(seq.roles).toEqual(['worker', 'verifier']);
      expect(seq.parallel).toEqual([false]);
      expect(Object.keys(seq.skipConditions)).toHaveLength(0);
    });

    it('should route simple tasks to scout + worker + verifier', () => {
      const seq = routeTask(makeClassification({ complexity: 'simple' }));
      expect(seq.roles).toEqual(['scout', 'worker', 'verifier']);
      expect(seq.parallel).toEqual([false, false]);
    });

    it('should route moderate tasks to scout + worker + reviewer + verifier', () => {
      const seq = routeTask(makeClassification({ complexity: 'moderate' }));
      expect(seq.roles).toEqual(['scout', 'worker', 'reviewer', 'verifier']);
      expect(seq.parallel).toEqual([false, false, false]);
      expect(seq.skipConditions.reviewer).toBe('budget_pressure > 0.8');
    });

    it('should route complex tasks to full pipeline', () => {
      const seq = routeTask(makeClassification({ complexity: 'complex', requiresResearch: true }));
      expect(seq.roles).toEqual(['scout', 'researcher', 'architect', 'worker', 'reviewer', 'verifier']);
      expect(seq.parallel[0]).toBe(true); // scout + researcher in parallel
      expect(seq.parallel[1]).toBe(false);
    });

    it('should add researcher skip condition for complex tasks without research', () => {
      const seq = routeTask(makeClassification({ complexity: 'complex', requiresResearch: false }));
      expect(seq.skipConditions.researcher).toBe('no_external_deps');
    });

    it('should not skip researcher for complex tasks with research', () => {
      const seq = routeTask(makeClassification({ complexity: 'complex', requiresResearch: true }));
      expect(seq.skipConditions.researcher).toBeUndefined();
    });

    it('should route epic tasks to full pipeline with no skip conditions', () => {
      const seq = routeTask(makeClassification({ complexity: 'epic' }));
      expect(seq.roles).toEqual(['scout', 'researcher', 'architect', 'worker', 'reviewer', 'verifier']);
      expect(seq.parallel[0]).toBe(true); // scout + researcher in parallel
      expect(Object.keys(seq.skipConditions)).toHaveLength(0);
    });

    it('should have correct parallel array length (roles.length - 1)', () => {
      for (const complexity of ['trivial', 'simple', 'moderate', 'complex', 'epic'] as const) {
        const seq = routeTask(makeClassification({ complexity }));
        expect(seq.parallel).toHaveLength(seq.roles.length - 1);
      }
    });

    it('should always include verifier as last role', () => {
      for (const complexity of ['trivial', 'simple', 'moderate', 'complex', 'epic'] as const) {
        const seq = routeTask(makeClassification({ complexity }));
        expect(seq.roles[seq.roles.length - 1]).toBe('verifier');
      }
    });

    it('should always include worker', () => {
      for (const complexity of ['trivial', 'simple', 'moderate', 'complex', 'epic'] as const) {
        const seq = routeTask(makeClassification({ complexity }));
        expect(seq.roles).toContain('worker');
      }
    });
  });

  describe('applySkipConditions', () => {
    it('should return unmodified sequence when no conditions match', () => {
      const seq: RoleSequence = {
        roles: ['scout', 'worker', 'reviewer', 'verifier'],
        parallel: [false, false, false],
        skipConditions: { reviewer: 'budget_pressure > 0.8' },
      };

      const result = applySkipConditions(seq, new Set());
      expect(result.roles).toEqual(['scout', 'worker', 'reviewer', 'verifier']);
      expect(result.parallel).toEqual([false, false, false]);
    });

    it('should skip a role when its condition is active', () => {
      const seq: RoleSequence = {
        roles: ['scout', 'worker', 'reviewer', 'verifier'],
        parallel: [false, false, false],
        skipConditions: { reviewer: 'budget_pressure > 0.8' },
      };

      const result = applySkipConditions(seq, new Set(['budget_pressure > 0.8']));
      expect(result.roles).toEqual(['scout', 'worker', 'verifier']);
    });

    it('should preserve parallel flags for adjacent kept roles', () => {
      const seq: RoleSequence = {
        roles: ['scout', 'researcher', 'architect', 'worker', 'verifier'],
        parallel: [true, false, false, false],
        skipConditions: {},
      };

      const result = applySkipConditions(seq, new Set());
      expect(result.roles).toEqual(['scout', 'researcher', 'architect', 'worker', 'verifier']);
      expect(result.parallel).toEqual([true, false, false, false]);
    });

    it('should collapse parallel flags when skipping intermediate roles', () => {
      const seq: RoleSequence = {
        roles: ['scout', 'researcher', 'architect', 'worker', 'verifier'],
        parallel: [true, false, false, false],
        skipConditions: { researcher: 'no_external_deps' },
      };

      const result = applySkipConditions(seq, new Set(['no_external_deps']));
      expect(result.roles).toEqual(['scout', 'architect', 'worker', 'verifier']);
      // scout -> architect is no longer adjacent, so parallel collapses to false
      expect(result.parallel[0]).toBe(false);
    });

    it('should handle skipping the first role', () => {
      const seq: RoleSequence = {
        roles: ['scout', 'worker', 'verifier'],
        parallel: [false, false],
        skipConditions: { scout: 'already_explored' },
      };

      const result = applySkipConditions(seq, new Set(['already_explored']));
      expect(result.roles).toEqual(['worker', 'verifier']);
      expect(result.parallel).toEqual([false]);
    });

    it('should handle skipping the last role', () => {
      const seq: RoleSequence = {
        roles: ['worker', 'reviewer', 'verifier'],
        parallel: [false, false],
        skipConditions: { verifier: 'skip_verify' },
      };

      const result = applySkipConditions(seq, new Set(['skip_verify']));
      expect(result.roles).toEqual(['worker', 'reviewer']);
      expect(result.parallel).toEqual([false]);
    });

    it('should handle skipping multiple roles', () => {
      const seq: RoleSequence = {
        roles: ['scout', 'researcher', 'architect', 'worker', 'reviewer', 'verifier'],
        parallel: [true, false, false, false, false],
        skipConditions: {
          researcher: 'no_research',
          reviewer: 'skip_review',
        },
      };

      const result = applySkipConditions(seq, new Set(['no_research', 'skip_review']));
      expect(result.roles).toEqual(['scout', 'architect', 'worker', 'verifier']);
    });

    it('should preserve skipConditions from original sequence', () => {
      const seq: RoleSequence = {
        roles: ['worker', 'verifier'],
        parallel: [false],
        skipConditions: { reviewer: 'budget_pressure > 0.8' },
      };

      const result = applySkipConditions(seq, new Set());
      expect(result.skipConditions).toBe(seq.skipConditions);
    });

    it('should handle empty role sequence gracefully', () => {
      const seq: RoleSequence = {
        roles: [],
        parallel: [],
        skipConditions: {},
      };

      const result = applySkipConditions(seq, new Set());
      expect(result.roles).toEqual([]);
      expect(result.parallel).toEqual([]);
    });

    it('should handle single-role sequence', () => {
      const seq: RoleSequence = {
        roles: ['worker'],
        parallel: [],
        skipConditions: {},
      };

      const result = applySkipConditions(seq, new Set());
      expect(result.roles).toEqual(['worker']);
      expect(result.parallel).toEqual([]);
    });
  });
});
