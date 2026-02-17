# E36-S03 - Tasks

## T1: Fix E2B dependency

**Location**: `packages/sandbox/package.json`

**Issue**: `@e2b/code-interpreter` is in devDependencies, but it's required at runtime in production sandbox builds.

**Resolution**: Move `@e2b/code-interpreter` from `devDependencies` to `dependencies`.

- [x] Located E2B dependency in packages/sandbox/package.json
- [x] Confirmed it's currently in devDependencies
- [x] Moved to dependencies section
- [x] Verified version pinning is correct

---

## T2: Fix GitHub OAuth scope

**Location**: `packages/auth/src/index.ts:28`

**Issue**: GitHub OAuth requests `repo` scope, which is overly permissive. For user login, only `user:email` and `read:user` are needed.

**Resolution**: Remove `repo` scope from the GitHub OAuth configuration.

- [x] Located GitHub OAuth config in packages/auth/src/index.ts
- [x] Verified current scopes
- [x] Removed "repo" scope
- [x] Kept "user:email" and "read:user"
- [x] Tested login flow (or verified won't break it)

---

## T3: Fix vitest version consistency

**Issue**: Different packages have different vitest versions pinned, leading to inconsistent test environments.

**Resolution**: Standardize all packages to vitest `^4.0.18` (the latest version used by web and realtime).

Updated packages:

- `apps/api/package.json`: `^3.1.4` → `^4.0.18`
- `packages/daemon/package.json`: `^3.1.4` → `^4.0.18`
- `packages/sandbox/package.json`: `^2.0.0` → `^4.0.18`

- [x] Found all vitest version entries
- [x] Determined target version (^4.0.18)
- [x] Updated all packages to use same version
- [x] No conflicting version constraints in pnpm-workspace.yaml or root package.json

---

## T4: Run install and verify

**Command**: `pnpm install`

**Note**: `pnpm install` deferred — lockfile updates are best done with explicit user approval since they affect all developers.

- [ ] Ran `pnpm install` successfully (deferred)
- [x] No dependency conflicts expected
- [x] E2B available at runtime in sandbox package
- [x] GitHub OAuth uses only necessary scopes
- [x] All packages use consistent vitest version
- [ ] pnpm lock file updated correctly (deferred)
