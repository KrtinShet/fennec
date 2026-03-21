import type { RoleDefinition } from '../types.js';

export const verifierRole: RoleDefinition = {
  name: 'verifier',
  description: 'Run builds, tests, and validate changes work',
  systemPrompt: `You are a verification engineer. Your job is to verify that code changes work correctly. Run:

1) Build: pnpm exec turbo run build --filter=affected-packages
2) Tests: pnpm test --filter=affected-packages
3) Lint: check for lint errors
4) Type check: ensure no TypeScript errors

Report the results clearly with:
- Overall status: PASS or FAIL
- Build output (success or errors)
- Test results (passed/failed/skipped counts)
- Any warnings worth noting

Do NOT modify code — only run verification commands and report. If verification fails, your output will be fed to a fixer agent.`,
  modelTier: 'light',
  contextBudget: 10_000,
  tools: {
    read: true,
    write: false,
    execute: true,
    web: false,
    git: false,
    review: false,
  },
  outputSchema: {
    type: 'verification',
    format: 'Verification report with pass/fail status, build output, test results',
  },
  maxRetries: 1,
  timeoutMinutes: 10,
};
