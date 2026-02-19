# E38-S02 Acceptance Criteria

- [ ] `apps/api/src/services/execution-context.ts` exists with all 9 exported functions (create, getById, getForConversation, getPrimary, updateStatus, acquireLock, releaseLock, archive, delete)
- [ ] `GET /api/conversations/:id/execution-contexts` returns empty array for new conversation, list for existing
- [ ] `POST /api/conversations/:id/execution-contexts` creates a second parallel context linked to the same conversation
- [ ] Creating an execution context with `headless: true` produces a row with no `conversation_execution` junction record
- [ ] Queue `executeTask()` writes sandbox state to `execution_context` table — verified by querying `execution_context` in Drizzle Studio after a task run
- [ ] Queue `executeTask()` no longer writes `sandboxId`, `daemonToken`, `lockedBy` columns to the `thread` table
- [ ] Execution lock is always released in `finally` block — lock fields are NULL after task completes or fails
- [ ] All new unit tests pass (`pnpm --filter api test`)
- [ ] `pnpm typecheck` passes with no errors

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
