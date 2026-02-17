# E36-S03 - Acceptance Criteria

## Acceptance Requirement

E2B is available in production builds. GitHub OAuth requests only minimal scopes. Consistent vitest version across all packages.

## Verification Checklist

### E2B Dependency Fix

- [ ] `@e2b/code-interpreter` is in `dependencies` (not `devDependencies`)
- [ ] packages/sandbox/package.json updated
- [ ] E2B is bundled with sandbox in production builds
- [ ] No import errors when loading sandbox module in production

### GitHub OAuth Scope Fix

- [ ] GitHub OAuth configuration removed `repo` scope
- [ ] Only `user:email` and `read:user` scopes remain
- [ ] Located in packages/auth/src/index.ts:28
- [ ] Login flow functions correctly with reduced scopes

### Vitest Version Consistency

- [ ] All package.json files have vitest in devDependencies
- [ ] All vitest versions match (same semver range)
- [ ] Examples checked:
  - [ ] packages/utils/package.json
  - [ ] packages/daemon/package.json
  - [ ] packages/realtime/package.json
  - [ ] packages/db/package.json
  - [ ] packages/auth/package.json
  - [ ] packages/types/package.json
  - [ ] packages/sandbox/package.json
  - [ ] apps/web/package.json
  - [ ] apps/api/package.json

### Installation Verification

- [ ] `pnpm install` runs successfully
- [ ] No dependency conflicts or resolution errors
- [ ] pnpm lock file updated
- [ ] `pnpm list --depth 0` shows no warnings
- [ ] All dependencies resolve cleanly

## Test Criteria

- [ ] Sandbox builds for production include E2B runtime
- [ ] GitHub OAuth login doesn't request repo permissions
- [ ] All test files run with consistent vitest environment
- [ ] No version mismatch warnings during install or build

## Success Definition

Package configuration is production-ready:

- **E2B**: Available at runtime in sandbox deployments
- **OAuth**: Only requests necessary user data permissions
- **Consistency**: All packages use the same test framework version
