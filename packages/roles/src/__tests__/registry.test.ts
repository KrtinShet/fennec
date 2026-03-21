import { describe, it, expect } from 'vitest';
import {
  getRole,
  getAllRoles,
  isValidRole,
  getRolesByTier,
  getWritableRoles,
  getReadOnlyRoles,
  ROLE_NAMES,
} from '../registry.js';
import type { RoleName } from '../types.js';

describe('Role Registry', () => {
  describe('ROLE_NAMES', () => {
    it('should contain exactly 7 roles', () => {
      expect(ROLE_NAMES).toHaveLength(7);
    });

    it('should contain all expected roles', () => {
      expect(ROLE_NAMES).toContain('scout');
      expect(ROLE_NAMES).toContain('researcher');
      expect(ROLE_NAMES).toContain('architect');
      expect(ROLE_NAMES).toContain('worker');
      expect(ROLE_NAMES).toContain('reviewer');
      expect(ROLE_NAMES).toContain('verifier');
      expect(ROLE_NAMES).toContain('fixer');
    });
  });

  describe('getRole', () => {
    it('should return the scout role', () => {
      const role = getRole('scout');
      expect(role.name).toBe('scout');
      expect(role.modelTier).toBe('light');
      expect(role.tools.read).toBe(true);
      expect(role.tools.write).toBe(false);
    });

    it('should return the researcher role', () => {
      const role = getRole('researcher');
      expect(role.name).toBe('researcher');
      expect(role.modelTier).toBe('light');
      expect(role.tools.web).toBe(true);
      expect(role.tools.write).toBe(false);
    });

    it('should return the architect role', () => {
      const role = getRole('architect');
      expect(role.name).toBe('architect');
      expect(role.modelTier).toBe('heavy');
      expect(role.tools.read).toBe(true);
      expect(role.tools.write).toBe(false);
    });

    it('should return the worker role', () => {
      const role = getRole('worker');
      expect(role.name).toBe('worker');
      expect(role.modelTier).toBe('standard');
      expect(role.tools.write).toBe(true);
      expect(role.tools.execute).toBe(true);
      expect(role.tools.git).toBe(true);
    });

    it('should return the reviewer role', () => {
      const role = getRole('reviewer');
      expect(role.name).toBe('reviewer');
      expect(role.modelTier).toBe('standard');
      expect(role.tools.review).toBe(true);
      expect(role.tools.write).toBe(false);
    });

    it('should return the verifier role', () => {
      const role = getRole('verifier');
      expect(role.name).toBe('verifier');
      expect(role.modelTier).toBe('light');
      expect(role.tools.execute).toBe(true);
      expect(role.tools.write).toBe(false);
    });

    it('should return the fixer role', () => {
      const role = getRole('fixer');
      expect(role.name).toBe('fixer');
      expect(role.modelTier).toBe('standard');
      expect(role.tools.write).toBe(true);
      expect(role.tools.execute).toBe(true);
      expect(role.tools.git).toBe(true);
    });

    it('should throw for unknown roles', () => {
      expect(() => getRole('unknown' as RoleName)).toThrow('Unknown role: unknown');
    });

    it('should return roles with non-empty system prompts', () => {
      for (const name of ROLE_NAMES) {
        const role = getRole(name);
        expect(role.systemPrompt.length).toBeGreaterThan(50);
      }
    });

    it('should return roles with non-empty descriptions', () => {
      for (const name of ROLE_NAMES) {
        const role = getRole(name);
        expect(role.description.length).toBeGreaterThan(10);
      }
    });

    it('should return roles with positive context budgets', () => {
      for (const name of ROLE_NAMES) {
        const role = getRole(name);
        expect(role.contextBudget).toBeGreaterThan(0);
      }
    });

    it('should return roles with positive timeouts', () => {
      for (const name of ROLE_NAMES) {
        const role = getRole(name);
        expect(role.timeoutMinutes).toBeGreaterThan(0);
      }
    });
  });

  describe('getAllRoles', () => {
    it('should return all 7 roles', () => {
      const all = getAllRoles();
      expect(all).toHaveLength(7);
    });

    it('should return unique role names', () => {
      const all = getAllRoles();
      const names = all.map((r) => r.name);
      expect(new Set(names).size).toBe(7);
    });
  });

  describe('isValidRole', () => {
    it('should return true for valid role names', () => {
      expect(isValidRole('scout')).toBe(true);
      expect(isValidRole('worker')).toBe(true);
      expect(isValidRole('fixer')).toBe(true);
    });

    it('should return false for invalid role names', () => {
      expect(isValidRole('unknown')).toBe(false);
      expect(isValidRole('')).toBe(false);
      expect(isValidRole('SCOUT')).toBe(false);
    });
  });

  describe('getRolesByTier', () => {
    it('should return light-tier roles', () => {
      const light = getRolesByTier('light');
      expect(light.length).toBeGreaterThan(0);
      for (const role of light) {
        expect(role.modelTier).toBe('light');
      }
      const names = light.map((r) => r.name);
      expect(names).toContain('scout');
      expect(names).toContain('researcher');
      expect(names).toContain('verifier');
    });

    it('should return standard-tier roles', () => {
      const standard = getRolesByTier('standard');
      expect(standard.length).toBeGreaterThan(0);
      for (const role of standard) {
        expect(role.modelTier).toBe('standard');
      }
      const names = standard.map((r) => r.name);
      expect(names).toContain('worker');
      expect(names).toContain('reviewer');
      expect(names).toContain('fixer');
    });

    it('should return heavy-tier roles', () => {
      const heavy = getRolesByTier('heavy');
      expect(heavy.length).toBeGreaterThan(0);
      for (const role of heavy) {
        expect(role.modelTier).toBe('heavy');
      }
      const names = heavy.map((r) => r.name);
      expect(names).toContain('architect');
    });

    it('should cover all roles across tiers', () => {
      const light = getRolesByTier('light');
      const standard = getRolesByTier('standard');
      const heavy = getRolesByTier('heavy');
      expect(light.length + standard.length + heavy.length).toBe(7);
    });
  });

  describe('getWritableRoles', () => {
    it('should return only roles with write access', () => {
      const writable = getWritableRoles();
      for (const role of writable) {
        expect(role.tools.write).toBe(true);
      }
      const names = writable.map((r) => r.name);
      expect(names).toContain('worker');
      expect(names).toContain('fixer');
      expect(names).not.toContain('scout');
      expect(names).not.toContain('reviewer');
    });
  });

  describe('getReadOnlyRoles', () => {
    it('should return only roles without write or execute access', () => {
      const readOnly = getReadOnlyRoles();
      for (const role of readOnly) {
        expect(role.tools.write).toBe(false);
        expect(role.tools.execute).toBe(false);
      }
      const names = readOnly.map((r) => r.name);
      expect(names).toContain('scout');
      expect(names).toContain('architect');
      expect(names).toContain('reviewer');
      expect(names).not.toContain('worker');
      expect(names).not.toContain('verifier');
    });
  });

  describe('tool access invariants', () => {
    it('scout should be read-only', () => {
      const role = getRole('scout');
      expect(role.tools).toEqual({
        read: true,
        write: false,
        execute: false,
        web: false,
        git: false,
        review: false,
      });
    });

    it('researcher should have read + web only', () => {
      const role = getRole('researcher');
      expect(role.tools).toEqual({
        read: true,
        write: false,
        execute: false,
        web: true,
        git: false,
        review: false,
      });
    });

    it('worker should have full implementation access', () => {
      const role = getRole('worker');
      expect(role.tools.read).toBe(true);
      expect(role.tools.write).toBe(true);
      expect(role.tools.execute).toBe(true);
      expect(role.tools.git).toBe(true);
      expect(role.tools.web).toBe(false);
      expect(role.tools.review).toBe(false);
    });

    it('verifier should be able to read and execute but not write', () => {
      const role = getRole('verifier');
      expect(role.tools.read).toBe(true);
      expect(role.tools.execute).toBe(true);
      expect(role.tools.write).toBe(false);
      expect(role.tools.git).toBe(false);
    });

    it('no role should have all tools enabled', () => {
      const all = getAllRoles();
      for (const role of all) {
        const allEnabled =
          role.tools.read &&
          role.tools.write &&
          role.tools.execute &&
          role.tools.web &&
          role.tools.git &&
          role.tools.review;
        expect(allEnabled).toBe(false);
      }
    });
  });
});
