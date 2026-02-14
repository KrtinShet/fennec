# E01-S04: Tasks

## T1: Create `packages/sandbox/src/sandbox.ts` -- getOrCreateSandbox() orchestration

- [x] Implement `getOrCreateSandbox(options)` that checks for existing sandbox or creates new
- [x] Accept workspace ID, thread ID, repository URL, and provider type
- [x] If sandbox exists and is hibernated, resume it
- [x] If sandbox exists and is running, return existing session
- [x] If no sandbox exists, create a new one via provider factory
- [ ] Return `{ session, sandboxId, isNew }` result object
- [x] Add structured logging for each lifecycle step

## T2: Create `packages/sandbox/src/setup.ts` -- setup functions

- [x] Implement `setupSandboxOneTime(session, options)` for first-time sandbox setup
- [x] One-time setup: git clone (blobless: `--filter=blob:none`), install dependencies
- [x] Implement `setupSandboxEveryTime(session, options)` for per-run setup
- [x] Per-run setup: git fetch, checkout branch, pull latest
- [x] Implement branch creation for new threads (`fennec/<threadId>`)
- [x] Configure git user.name and user.email for Fennec commits
- [x] Handle clone failures with retry (network issues)

## T3: Create `packages/sandbox/src/env.ts` -- environment variable injection

- [x] Implement `injectEnvironment(session, envVars)` to write env vars into sandbox
- [ ] Write `.env` file to workspace root
- [x] Set environment variables for daemon process (API URL, daemon token, thread ID)
- [ ] Support secret masking in logs (never log env var values)
- [x] Validate required env vars are present before injection

## T4: Create `packages/sandbox/src/daemon.ts` -- daemon installation

- [x] Implement `installDaemon(session, daemonBundle)` to write daemon to sandbox
- [x] Write bundled daemon `.mjs` file to `/tmp/fennec-daemon.mjs`
- [x] Start daemon process in background within sandbox
- [x] Wait for daemon health check (ping via Unix socket)
- [ ] Return daemon process info (PID, socket path)
- [x] Handle daemon startup failures with descriptive errors

## T5: Implement git clone, branch creation, git config in setup

- [x] Clone using blobless filter: `git clone --filter=blob:none <url>`
- [x] Support cloning with auth token for private repos (via `https://<token>@github.com/...`)
- [x] Create feature branch: `git checkout -b fennec/<threadId>`
- [x] Set git config: `git config user.name "Fennec"`, `git config user.email "fennec@fennec.dev"`
- [ ] Handle large repos gracefully (shallow clone option)
- [x] Verify clone success before proceeding
