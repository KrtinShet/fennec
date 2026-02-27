---
name: verify
description: Build & test verification after implementation. Run after writing code, fixing bugs, or making any daemon/API/streaming changes. Automatically restarts daemon if source changed. Triggers on "verify", "check it works", "smoke test", "does it work".
---

# Verify

Post-implementation verification. Run this after any code change to confirm it actually works.

## Steps

### 1. Build

```bash
pnpm exec turbo run build --filter="!@fennec/web" --filter="!@fennec/web-next"
```

If build fails, fix the errors and rebuild. Do not proceed until clean.

### 2. Test

Run tests for every package that was modified:

```bash
pnpm test --filter @fennec/<package>
```

If tests fail, fix them. Do not proceed until green.

### 3. Daemon (if daemon source changed)

Check what files were modified in this session. If ANY file under `apps/daemon/src/` or `packages/plugins/agent-claude-code/src/` was touched:

a. Check if daemon is running:
```bash
curl -s http://localhost:4567/api/health
```

b. If running, check what process is using the port:
```bash
lsof -ti :4567
ps -p <PID> -o pid,command
```

c. Determine if it's running from `dist/` (built) or `src/` (tsx dev):
   - If tsx/src: the daemon has stale code. Kill it and restart from dist.
   - If dist: the daemon has stale code. Kill it and restart.

d. Kill old process and wait for port release:
```bash
kill <PID>
sleep 2
```

e. Start daemon from built output:
```bash
cd apps/daemon && DATABASE_URL=postgresql://fennec:fennec@localhost:5432/fennec node dist/server.js &
sleep 3
```

f. Verify:
```bash
curl -s http://localhost:4567/api/health
```

### 4. API Smoke Test (if routes changed)

Hit the affected endpoints with curl. Examples:

```bash
# Projects
curl -s http://localhost:4567/api/projects

# Chat threads
curl -s http://localhost:4567/api/chat/threads

# Create + verify round-trip
curl -s -X POST http://localhost:4567/api/chat/threads \
  -H 'Content-Type: application/json' \
  -d '{"title": "smoke test"}' | jq .id
```

### 5. Streaming (if SSE/WebSocket/agent spawn changed)

a. Create a test thread
b. Add a user message
c. Spawn an agent
d. Connect to SSE stream and verify events arrive:
```bash
curl -s -N --max-time 30 "http://localhost:4567/api/chat/threads/<id>/stream"
```
e. Verify you see: `status`, `text_delta`, and `done` events

### 6. Cleanup

- Kill any test threads/agents you created
- Remove test data if appropriate
- Report what was verified and what the results were

## Failure Protocol

If any step fails:
1. Diagnose the root cause
2. Fix it
3. Re-run verification from step 1
4. Do NOT report "done" until all steps pass

If you genuinely cannot fix something (permissions, user terminal needed, external service down):
1. State exactly what's blocked and why
2. Provide the exact command the user needs to run
3. Explain what you expect to happen after they run it
