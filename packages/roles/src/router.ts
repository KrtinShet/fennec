import type { TaskClassification, RoleSequence } from './types.js';

/**
 * Route a classified task to the appropriate role sequence.
 *
 * The sequence determines which agent roles run and in what order.
 * The `parallel` array indicates which adjacent roles can execute
 * concurrently (e.g., scout + researcher can run in parallel for
 * complex tasks).
 *
 * Skip conditions are string expressions evaluated at runtime to
 * optionally bypass a role (e.g., skip researcher when there are
 * no external dependencies).
 */
export function routeTask(classification: TaskClassification): RoleSequence {
  switch (classification.complexity) {
    case 'trivial':
      // Simple change, no exploration needed
      return {
        roles: ['worker', 'verifier'],
        parallel: [false],
        skipConditions: {},
      };

    case 'simple':
      // Quick scout, then implement
      return {
        roles: ['scout', 'worker', 'verifier'],
        parallel: [false, false],
        skipConditions: {},
      };

    case 'moderate':
      // Full pipeline minus architect
      return {
        roles: ['scout', 'worker', 'reviewer', 'verifier'],
        parallel: [false, false, false],
        skipConditions: { reviewer: 'budget_pressure > 0.8' },
      };

    case 'complex': {
      // Full pipeline — scout + researcher run in parallel
      const seq: RoleSequence = {
        roles: ['scout', 'researcher', 'architect', 'worker', 'reviewer', 'verifier'],
        parallel: [true, false, false, false, false],
        skipConditions: {},
      };

      // Skip researcher if no external deps detected
      if (!classification.requiresResearch) {
        seq.skipConditions.researcher = 'no_external_deps';
      }

      return seq;
    }

    case 'epic':
      // Full pipeline, no skipping — architect is critical
      return {
        roles: ['scout', 'researcher', 'architect', 'worker', 'reviewer', 'verifier'],
        parallel: [true, false, false, false, false],
        skipConditions: {},
      };
  }
}

/**
 * Given a role sequence and a set of active skip conditions,
 * return the effective roles after applying skip logic.
 *
 * @param sequence - The full role sequence
 * @param activeConditions - Set of condition strings that are currently true
 * @returns Filtered role list with adjusted parallel flags
 */
export function applySkipConditions(
  sequence: RoleSequence,
  activeConditions: ReadonlySet<string>,
): RoleSequence {
  const filteredRoles: RoleSequence['roles'] = [];
  const filteredParallel: boolean[] = [];

  for (let i = 0; i < sequence.roles.length; i++) {
    const role = sequence.roles[i]!;
    const skipCondition = sequence.skipConditions[role];

    if (skipCondition && activeConditions.has(skipCondition)) {
      // Skip this role — don't add it or its parallel flag
      continue;
    }

    // If this isn't the first kept role, carry forward the parallel flag
    // from the previous kept role's position
    if (filteredRoles.length > 0) {
      // Use the parallel flag between the previous kept role and this one.
      // If we skipped intermediate roles, we collapse to sequential (false).
      const prevOrigIdx = sequence.roles.indexOf(filteredRoles[filteredRoles.length - 1]!);
      const parallelFlag = i === prevOrigIdx + 1 ? (sequence.parallel[prevOrigIdx] ?? false) : false;
      filteredParallel.push(parallelFlag);
    }

    filteredRoles.push(role);
  }

  return {
    roles: filteredRoles,
    parallel: filteredParallel,
    skipConditions: sequence.skipConditions,
  };
}
