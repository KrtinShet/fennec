# E01-S04: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Full sandbox lifecycle works end-to-end

- [ ] `getOrCreateSandbox()` provisions a new sandbox when none exists
- [ ] `getOrCreateSandbox()` resumes an existing hibernated sandbox
- [ ] `getOrCreateSandbox()` returns an existing running session

### AC2: Repository is cloned and configured

- [ ] Repo is cloned with blobless filter into `/workspace/<repo-name>`
- [ ] Feature branch `fennec/<threadId>` is created and checked out
- [ ] Git user.name and user.email are configured as "Fennec"
- [ ] Private repos can be cloned with auth token

### AC3: Environment is injected correctly

- [ ] `.env` file is written to workspace root with required variables
- [ ] Env var values are never printed in logs
- [ ] Missing required env vars produce a clear error

### AC4: Daemon is installed and running

- [ ] Daemon bundle is written to `/tmp/fennec-daemon.mjs`
- [ ] Daemon process starts and responds to health check
- [ ] Daemon startup failure produces a descriptive error

### AC5: Setup is idempotent

- [ ] Running setup twice does not duplicate the clone or break git state
- [ ] Per-run setup fetches latest changes without conflicts
