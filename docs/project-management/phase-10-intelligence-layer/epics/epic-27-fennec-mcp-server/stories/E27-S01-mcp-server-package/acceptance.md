# E27-S01 Acceptance Criteria

## Outcome-Based Criteria

### AC1: MCP server starts and registers all 6 tools via stdio transport

- [x] Running `node dist/mcp-server.mjs` starts the server on stdio
- [x] Server registers exactly 6 tools: `fennec_get_context`, `fennec_list_tasks`, `fennec_create_task`, `fennec_update_task`, `fennec_send_message`, `fennec_search_knowledge`
- [x] Server responds to MCP initialization handshake
- [x] No MCP resources are registered (context compiler handles pre-flight knowledge)

### AC2: Task tools support single-item and batch operations

- [x] `fennec_list_tasks` returns tasks filtered by status, sprint, assignee, or threadId
- [x] `fennec_create_task` accepts a single task object and returns the created task
- [x] `fennec_create_task` accepts an array of task objects and returns all created tasks (batch)
- [x] `fennec_update_task` accepts a single update object and returns the updated task
- [x] `fennec_update_task` accepts an array of update objects and returns all updated tasks (batch)
- [x] Batch responses include per-item success/error reporting

### AC3: Context, message, and knowledge tools return correct data

- [x] `fennec_get_context` returns current thread, project, workspace, and active sprint info without requiring parameters
- [x] `fennec_send_message` posts a message to the current thread (defaults to `FENNEC_THREAD_ID`) and returns confirmation
- [x] `fennec_send_message` posts to a specified `threadId` when provided
- [x] `fennec_search_knowledge` returns relevant knowledge base results for a given query scoped to the current workspace

### AC4: Auth via FENNEC_TOKEN env var works correctly

- [x] Server reads `FENNEC_TOKEN` from environment and uses it for all API calls
- [x] Server fails with a clear, actionable error message when `FENNEC_TOKEN` is not set
- [x] All outbound API requests include `Authorization: Bearer <token>` header

### AC5: esbuild produces deployable single-file bundle

- [x] `pnpm build --filter @fennec/mcp-server` succeeds
- [x] Build produces `dist/mcp-server.mjs` as a single self-contained file
- [x] Bundle runs standalone with `node dist/mcp-server.mjs` without requiring `node_modules`
- [x] Bundle size is reasonable (under 2MB)
