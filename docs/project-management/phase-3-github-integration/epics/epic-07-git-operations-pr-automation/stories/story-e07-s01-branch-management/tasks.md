# E07-S01: Tasks

## T1: Create branch naming service

- [ ] Create `apps/api/src/services/branch-naming.ts`
- [ ] Implement `generateBranchName(threadSlug: string): string` -- returns `fennec/<slug>-<short-hash>`
- [ ] Slugify thread title: lowercase, replace spaces/special chars with hyphens, truncate to 50 chars
- [ ] Append short hash (6 chars) from thread ID for uniqueness
- [ ] Validate branch name against git naming rules (no double dots, no trailing dots, etc.)
- [ ] Add unit tests for edge cases (special characters, long titles, unicode)

## T2: Create git operations service

- [ ] Create `apps/api/src/services/git-operations.ts`
- [ ] Implement `gitClone(sandbox, repoUrl, branch?, token?)` -- clone repo into sandbox
- [ ] Implement `gitCommit(sandbox, message)` -- stage all changes and commit
- [ ] Implement `gitPush(sandbox, remote, branch, token)` -- push branch to remote
- [ ] Implement `gitDiff(sandbox)` -- return diff of current changes
- [ ] Implement `gitCreateBranch(sandbox, branchName)` -- create and checkout new branch
- [ ] All operations use sandbox `runCommand()` method

## T3: Implement blobless clone

- [ ] Use `--filter=blob:none` flag for `git clone` commands
- [ ] Set `--depth=1` as additional option for initial clones
- [ ] Configure git credential helper to use installation token
- [ ] Set `git config user.name "Fennec Bot"` and `git config user.email "bot@fennec.dev"`
- [ ] Handle clone failures with retry logic (network issues)

## T4: Implement upstream sync

- [ ] Implement `gitSyncUpstream(sandbox, baseBranch)` -- pull --rebase from upstream
- [ ] Call sync before agent execution starts
- [ ] Handle rebase conflicts: abort rebase and report conflict to user
- [ ] Log sync operations for debugging
