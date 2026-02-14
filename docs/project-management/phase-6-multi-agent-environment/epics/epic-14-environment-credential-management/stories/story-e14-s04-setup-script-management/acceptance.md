# E14-S04: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Users can define custom setup scripts per repo

- [ ] Setup script editor allows writing bash scripts
- [ ] Scripts are saved and can be retrieved for editing
- [ ] Script content is validated for size limits

### AC2: Scripts execute during sandbox boot

- [ ] Setup script runs during sandbox one-time initialization
- [ ] Script has access to the cloned repository and environment variables
- [ ] Script execution respects the 5-minute timeout
- [ ] Script failure does not prevent sandbox from completing setup

### AC3: Script output is visible in thread

- [ ] Setup script stdout/stderr appears as a system message in the thread
- [ ] Exit code and execution duration are displayed
- [ ] Failed scripts show error output for debugging
- [ ] Script status is broadcast to connected WebSocket clients
