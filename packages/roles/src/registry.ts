import type { RoleDefinition, RoleName } from './types.js';
import { scoutRole } from './prompts/scout.js';
import { researcherRole } from './prompts/researcher.js';
import { architectRole } from './prompts/architect.js';
import { workerRole } from './prompts/worker.js';
import { reviewerRole } from './prompts/reviewer.js';
import { verifierRole } from './prompts/verifier.js';
import { fixerRole } from './prompts/fixer.js';

/** Immutable registry of all agent role definitions */
const roles: ReadonlyMap<RoleName, RoleDefinition> = new Map<RoleName, RoleDefinition>([
  ['scout', scoutRole],
  ['researcher', researcherRole],
  ['architect', architectRole],
  ['worker', workerRole],
  ['reviewer', reviewerRole],
  ['verifier', verifierRole],
  ['fixer', fixerRole],
]);

/** All valid role names */
export const ROLE_NAMES: readonly RoleName[] = [
  'scout',
  'researcher',
  'architect',
  'worker',
  'reviewer',
  'verifier',
  'fixer',
] as const;

/**
 * Get a role definition by name.
 * @throws if the role name is not recognized
 */
export function getRole(name: RoleName): RoleDefinition {
  const role = roles.get(name);
  if (!role) {
    throw new Error(`Unknown role: ${name}`);
  }
  return role;
}

/**
 * Get all role definitions.
 */
export function getAllRoles(): readonly RoleDefinition[] {
  return [...roles.values()];
}

/**
 * Check whether a string is a valid role name.
 */
export function isValidRole(name: string): name is RoleName {
  return roles.has(name as RoleName);
}

/**
 * Get roles filtered by model tier.
 */
export function getRolesByTier(tier: RoleDefinition['modelTier']): readonly RoleDefinition[] {
  return [...roles.values()].filter((r) => r.modelTier === tier);
}

/**
 * Get roles that have write access (can modify files).
 */
export function getWritableRoles(): readonly RoleDefinition[] {
  return [...roles.values()].filter((r) => r.tools.write);
}

/**
 * Get roles that are read-only (cannot modify files or execute commands).
 */
export function getReadOnlyRoles(): readonly RoleDefinition[] {
  return [...roles.values()].filter((r) => !r.tools.write && !r.tools.execute);
}
