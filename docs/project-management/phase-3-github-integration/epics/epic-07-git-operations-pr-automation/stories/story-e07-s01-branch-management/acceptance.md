# E07-S01: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Branches create with consistent naming

- [ ] Branch names follow pattern `fennec/<slug>-<hash>` (e.g., `fennec/fix-login-bug-a1b2c3`)
- [ ] Special characters in thread titles are properly sanitized
- [ ] Long titles are truncated without breaking the name
- [ ] Each thread generates a unique branch name

### AC2: Git operations execute within sandbox

- [ ] `gitClone` successfully clones a repository into the sandbox filesystem
- [ ] `gitCommit` creates a commit with the specified message
- [ ] `gitPush` pushes commits to the remote repository
- [ ] `gitDiff` returns the diff of uncommitted changes
- [ ] All operations return structured results with exit codes

### AC3: Blobless clone reduces setup time

- [ ] Clone uses `--filter=blob:none` flag
- [ ] Git credentials are configured for authenticated access
- [ ] Git user identity is set (Fennec Bot)
- [ ] Clone failures retry before reporting error

### AC4: Upstream sync works before agent execution

- [ ] Rebase from upstream base branch succeeds for clean histories
- [ ] Rebase conflicts are detected and reported (not silently swallowed)
- [ ] Failed sync does not leave the sandbox in a broken git state
