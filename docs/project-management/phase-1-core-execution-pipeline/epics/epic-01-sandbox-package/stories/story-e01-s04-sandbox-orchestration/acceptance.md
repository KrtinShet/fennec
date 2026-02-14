# E01-S04: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Full sandbox lifecycle works end-to-end

- [x] `getOrCreateSandbox()` provisions a new sandbox when none exists
- [x] `getOrCreateSandbox()` resumes an existing hibernated sandbox
- [x] `getOrCreateSandbox()` returns an existing running session

### AC2: Repository is cloned and configured

- [x] Repo is cloned with blobless filter into `/workspace/<repo-name>`
- [x] Feature branch `fennec/<threadId>` is created and checked out
- [x] Git user.name and user.email are configured as "Fennec"
- [x] Private repos can be cloned with auth token

### AC3: Environment is injected correctly

- [x] `.env` file is written to workspace root with required variables
- [x] Env var values are never printed in logs
- [x] Missing required env vars produce a clear error

### AC4: Daemon is installed and running

- [x] Daemon bundle is written to `/tmp/fennec-daemon.mjs`
- [x] Daemon process starts and responds to health check
- [x] Daemon startup failure produces a descriptive error

### AC5: Setup is idempotent

- [x] Running setup twice does not duplicate the clone or break git state
- [x] Per-run setup fetches latest changes without conflicts
