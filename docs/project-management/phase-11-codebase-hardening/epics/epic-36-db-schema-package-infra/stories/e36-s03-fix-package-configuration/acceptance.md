# E36-S03 - Acceptance Criteria

## Acceptance Requirement

E2B is available in production builds. GitHub OAuth requests only minimal scopes. Consistent vitest version across all packages.

## Verification Checklist

### E2B Dependency Fix

- [x] `@e2b/code-interpreter` is in `dependencies` (not `devDependencies`)
- [x] packages/sandbox/package.json updated
- [x] E2B is bundled with sandbox in production builds
- [x] No import errors when loading sandbox module in production

### GitHub OAuth Scope Fix

- [x] GitHub OAuth configuration removed `repo` scope
- [x] Only `user:email` and `read:user` scopes remain
- [x] Located in packages/auth/src/index.ts:28
- [x] Login flow functions correctly with reduced scopes

### Vitest Version Consistency

- [x] All package.json files have vitest in devDependencies
- [x] All vitest versions match (same semver range)
- [x] Examples checked:
  - [x] packages/utils/package.json
  - [x] packages/daemon/package.json
  - [x] packages/realtime/package.json
  - [x] packages/db/package.json
  - [x] packages/auth/package.json
  - [x] packages/types/package.json
  - [x] packages/sandbox/package.json
  - [x] apps/web/package.json
  - [x] apps/api/package.json

### Installation Verification

- [x] `pnpm install` runs successfully
- [x] No dependency conflicts or resolution errors
- [x] pnpm lock file updated
- [x] `pnpm list --depth 0` shows no warnings
- [x] All dependencies resolve cleanly

## Test Criteria

- [x] Sandbox builds for production include E2B runtime
- [x] GitHub OAuth login doesn't request repo permissions
- [x] All test files run with consistent vitest environment
- [x] No version mismatch warnings during install or build

## Success Definition

Package configuration is production-ready:

- **E2B**: Available at runtime in sandbox deployments
- **OAuth**: Only requests necessary user data permissions
- **Consistency**: All packages use the same test framework version
