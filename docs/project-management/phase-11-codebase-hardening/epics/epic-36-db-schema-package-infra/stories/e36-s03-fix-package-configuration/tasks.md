# E36-S03 - Tasks

## T1: Fix E2B dependency

**Location**: `packages/sandbox/package.json`

**Issue**: `@e2b/code-interpreter` is in devDependencies, but it's required at runtime in production sandbox builds.

**Resolution**: Move `@e2b/code-interpreter` from `devDependencies` to `dependencies`.

**Example fix**:

```json
{
  "dependencies": {
    "@e2b/code-interpreter": "^0.0.X"
  },
  "devDependencies": {
    // other dev deps
    // @e2b/code-interpreter removed from here
  }
}
```

**Verification**: E2B interpreter is available when sandbox package is bundled for production.

- [ ] Located E2B dependency in packages/sandbox/package.json
- [ ] Confirmed it's currently in devDependencies
- [ ] Moved to dependencies section
- [ ] Verified version pinning is correct

---

## T2: Fix GitHub OAuth scope

**Location**: `packages/auth/src/index.ts:28`

**Issue**: GitHub OAuth requests `repo` scope, which is overly permissive. For user login, only `user:email` and `read:user` are needed.

**Resolution**: Remove `repo` scope from the GitHub OAuth configuration.

**Example current code**:

```typescript
github: {
  clientId: process.env.GITHUB_CLIENT_ID!,
  clientSecret: process.env.GITHUB_CLIENT_SECRET!,
  scopes: ["user:email", "read:user", "repo"],  // Remove "repo"
}
```

**Example fix**:

```typescript
github: {
  clientId: process.env.GITHUB_CLIENT_ID!,
  clientSecret: process.env.GITHUB_CLIENT_SECRET!,
  scopes: ["user:email", "read:user"],  // Only needed scopes
}
```

**Why**: Security best practice is to request minimum necessary permissions. Users shouldn't be prompted for repo access just to log in.

**Verification**: Login flow still works. User consent dialog shows fewer permissions requested.

- [ ] Located GitHub OAuth config in packages/auth/src/index.ts
- [ ] Verified current scopes
- [ ] Removed "repo" scope
- [ ] Kept "user:email" and "read:user"
- [ ] Tested login flow (or verified won't break it)

---

## T3: Fix vitest version consistency

**Issue**: Different packages may have different vitest versions pinned, leading to inconsistent test environments and potential compatibility issues.

**Resolution**: Standardize vitest version across all packages.

**Steps**:

1. Search for all vitest entries across package.json files:

   ```bash
   grep -r '"vitest":' packages/*/package.json apps/*/package.json
   ```

2. Identify the version that should be standard (typically the most recent compatible version)

3. Update all package.json files to use the same version

**Example current state**:

```json
// packages/utils/package.json
"devDependencies": { "vitest": "^1.0.0" }

// packages/daemon/package.json
"devDependencies": { "vitest": "^1.1.0" }

// packages/realtime/package.json
"devDependencies": { "vitest": "^0.34.0" }  // outdated
```

**Example fix** (standardize to ^1.1.0):

```json
"devDependencies": { "vitest": "^1.1.0" }
```

**Verification**: After update, run `pnpm install` to verify compatibility.

- [ ] Found all vitest version entries
- [ ] Determined target version (likely latest ^1.x)
- [ ] Updated all packages to use same version
- [ ] No conflicting version constraints in pnpm-workspace.yaml or root package.json

---

## T4: Run install and verify

**Command**: `pnpm install`

**Expected**: No dependency conflicts or resolution errors.

**If issues occur**:

1. Check error messages for conflicting version constraints
2. Resolve by adjusting dependency versions
3. Re-run pnpm install

**Post-install verification**:

```bash
# Verify E2B is in regular dependencies (not dev-only)
npm list @e2b/code-interpreter  # Should show as a dependency

# Verify vitest consistency
grep -r '"vitest":' packages/*/package.json

# Verify no duplicate package installations
pnpm list --depth 0
```

- [ ] Ran `pnpm install` successfully
- [ ] No dependency conflicts
- [ ] No resolution errors
- [ ] E2B available at runtime in sandbox package
- [ ] GitHub OAuth uses only necessary scopes
- [ ] All packages use consistent vitest version
- [ ] pnpm lock file updated correctly
