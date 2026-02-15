# E07-S01: Tasks

## T1: Create branch naming service

- [x] Create `apps/api/src/services/branch-naming.ts`
- [x] Implement `generateBranchName(threadSlug: string): string` -- returns `fennec/<slug>-<short-hash>`
- [x] Slugify thread title: lowercase, replace spaces/special chars with hyphens, truncate to 50 chars
- [x] Append short hash (6 chars) from thread ID for uniqueness
- [x] Validate branch name against git naming rules (no double dots, no trailing dots, etc.)
- [x] Add unit tests for edge cases (special characters, long titles, unicode)

## T2: Create git operations service

- [x] Create `apps/api/src/services/git-operations.ts`
- [x] Implement `gitClone(sandbox, repoUrl, branch?, token?)` -- clone repo into sandbox
- [x] Implement `gitCommit(sandbox, message)` -- stage all changes and commit
- [x] Implement `gitPush(sandbox, remote, branch, token)` -- push branch to remote
- [x] Implement `gitDiff(sandbox)` -- return diff of current changes
- [x] Implement `gitCreateBranch(sandbox, branchName)` -- create and checkout new branch
- [x] All operations use sandbox `runCommand()` method

## T3: Implement blobless clone

- [x] Use `--filter=blob:none` flag for `git clone` commands
- [x] Set `--depth=1` as additional option for initial clones
- [x] Configure git credential helper to use installation token
- [x] Set `git config user.name "Fennec Bot"` and `git config user.email "bot@fennec.dev"`
- [x] Handle clone failures with retry logic (network issues)

## T4: Implement upstream sync

- [x] Implement `gitSyncUpstream(sandbox, baseBranch)` -- pull --rebase from upstream
- [x] Call sync before agent execution starts
- [x] Handle rebase conflicts: abort rebase and report conflict to user
- [x] Log sync operations for debugging
