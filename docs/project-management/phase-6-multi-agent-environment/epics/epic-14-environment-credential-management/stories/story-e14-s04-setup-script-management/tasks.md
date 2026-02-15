# E14-S04: Tasks

## T1: Add setup script editor to environment settings

- [x] Create `apps/web/src/components/settings/setup-script-settings.tsx`
- [x] Add code editor component for editing `fennec-setup.sh` content
- [x] Use a monospace font with basic syntax highlighting for bash
- [x] Add save button that persists script via API
- [x] Show script execution history (last run time, exit code, duration)
- [x] Add documentation/help text explaining setup script purpose and constraints

## T2: Implement setup script storage and retrieval via API

- [x] Add POST `/api/repositories/:id/setup-script` -- store/update setup script content
- [x] Add GET `/api/repositories/:id/setup-script` -- retrieve setup script content
- [x] Store script content in database associated with the repository
- [x] Validate script content is not empty and does not exceed size limit (64KB)
- [x] Return script metadata: content, updatedAt, lastRunAt, lastExitCode

## T3: Execute setup script during sandbox one-time setup with timeout

- [x] Update `packages/sandbox/src/setup.ts` to check for setup script
- [x] Fetch setup script from API during sandbox initialization
- [x] Write script to sandbox filesystem at `/tmp/fennec-setup.sh`
- [x] Execute script with `bash /tmp/fennec-setup.sh` with 5-minute timeout
- [x] Capture stdout and stderr from script execution
- [x] Handle script failure: log error, continue with sandbox setup (non-blocking)
- [x] Handle timeout: kill script, log timeout error

## T4: Show setup script output in thread as system message

- [x] After script execution, POST script output as a system message to the thread
- [x] Include exit code and execution duration in the message
- [x] Format output clearly: "Setup script completed (exit code 0, 23s)"
- [x] On failure: "Setup script failed (exit code 1, 45s)" with stderr output
- [x] Broadcast setup script status via WebSocket for live thread view
