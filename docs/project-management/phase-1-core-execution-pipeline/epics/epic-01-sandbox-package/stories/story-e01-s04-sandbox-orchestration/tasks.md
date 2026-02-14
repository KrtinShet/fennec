# E01-S04: Tasks

## T1: Create `packages/sandbox/src/sandbox.ts` -- getOrCreateSandbox() orchestration

- [ ] Implement `getOrCreateSandbox(options)` that checks for existing sandbox or creates new
- [ ] Accept workspace ID, thread ID, repository URL, and provider type
- [ ] If sandbox exists and is hibernated, resume it
- [ ] If sandbox exists and is running, return existing session
- [ ] If no sandbox exists, create a new one via provider factory
- [ ] Return `{ session, sandboxId, isNew }` result object
- [ ] Add structured logging for each lifecycle step

## T2: Create `packages/sandbox/src/setup.ts` -- setup functions

- [ ] Implement `setupSandboxOneTime(session, options)` for first-time sandbox setup
- [ ] One-time setup: git clone (blobless: `--filter=blob:none`), install dependencies
- [ ] Implement `setupSandboxEveryTime(session, options)` for per-run setup
- [ ] Per-run setup: git fetch, checkout branch, pull latest
- [ ] Implement branch creation for new threads (`fennec/<threadId>`)
- [ ] Configure git user.name and user.email for Fennec commits
- [ ] Handle clone failures with retry (network issues)

## T3: Create `packages/sandbox/src/env.ts` -- environment variable injection

- [ ] Implement `injectEnvironment(session, envVars)` to write env vars into sandbox
- [ ] Write `.env` file to workspace root
- [ ] Set environment variables for daemon process (API URL, daemon token, thread ID)
- [ ] Support secret masking in logs (never log env var values)
- [ ] Validate required env vars are present before injection

## T4: Create `packages/sandbox/src/daemon.ts` -- daemon installation

- [ ] Implement `installDaemon(session, daemonBundle)` to write daemon to sandbox
- [ ] Write bundled daemon `.mjs` file to `/tmp/fennec-daemon.mjs`
- [ ] Start daemon process in background within sandbox
- [ ] Wait for daemon health check (ping via Unix socket)
- [ ] Return daemon process info (PID, socket path)
- [ ] Handle daemon startup failures with descriptive errors

## T5: Implement git clone, branch creation, git config in setup

- [ ] Clone using blobless filter: `git clone --filter=blob:none <url>`
- [ ] Support cloning with auth token for private repos (via `https://<token>@github.com/...`)
- [ ] Create feature branch: `git checkout -b fennec/<threadId>`
- [ ] Set git config: `git config user.name "Fennec"`, `git config user.email "fennec@fennec.dev"`
- [ ] Handle large repos gracefully (shallow clone option)
- [ ] Verify clone success before proceeding
