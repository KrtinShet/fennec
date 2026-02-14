# E14-S04: Tasks

## T1: Add setup script editor to environment settings

- [ ] Create `apps/web/src/components/settings/setup-script-settings.tsx`
- [ ] Add code editor component for editing `fennec-setup.sh` content
- [ ] Use a monospace font with basic syntax highlighting for bash
- [ ] Add save button that persists script via API
- [ ] Show script execution history (last run time, exit code, duration)
- [ ] Add documentation/help text explaining setup script purpose and constraints

## T2: Implement setup script storage and retrieval via API

- [ ] Add POST `/api/repositories/:id/setup-script` -- store/update setup script content
- [ ] Add GET `/api/repositories/:id/setup-script` -- retrieve setup script content
- [ ] Store script content in database associated with the repository
- [ ] Validate script content is not empty and does not exceed size limit (64KB)
- [ ] Return script metadata: content, updatedAt, lastRunAt, lastExitCode

## T3: Execute setup script during sandbox one-time setup with timeout

- [ ] Update `packages/sandbox/src/setup.ts` to check for setup script
- [ ] Fetch setup script from API during sandbox initialization
- [ ] Write script to sandbox filesystem at `/tmp/fennec-setup.sh`
- [ ] Execute script with `bash /tmp/fennec-setup.sh` with 5-minute timeout
- [ ] Capture stdout and stderr from script execution
- [ ] Handle script failure: log error, continue with sandbox setup (non-blocking)
- [ ] Handle timeout: kill script, log timeout error

## T4: Show setup script output in thread as system message

- [ ] After script execution, POST script output as a system message to the thread
- [ ] Include exit code and execution duration in the message
- [ ] Format output clearly: "Setup script completed (exit code 0, 23s)"
- [ ] On failure: "Setup script failed (exit code 1, 45s)" with stderr output
- [ ] Broadcast setup script status via WebSocket for live thread view
