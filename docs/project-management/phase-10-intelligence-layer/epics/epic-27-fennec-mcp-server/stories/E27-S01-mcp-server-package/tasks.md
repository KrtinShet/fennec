# E27-S01 Task Breakdown

## T1: Package Scaffolding

- [ ] Create `packages/mcp-server/package.json` with `@fennec/mcp-server` name, `@modelcontextprotocol/sdk` dependency, bin entry for `fennec-mcp-server`
- [ ] Create `packages/mcp-server/tsconfig.json` extending root config
- [ ] Create `packages/mcp-server/src/index.ts` as stdio server entry point — register all 6 tools, start stdio transport
- [ ] Add `packages/mcp-server` to `pnpm-workspace.yaml`
- [ ] Create `packages/mcp-server/build.ts` — esbuild bundler producing single `mcp-server.mjs` (mirror `packages/daemon/build.ts` pattern)
- [ ] Add `build` script to package.json that runs esbuild bundler
- [ ] Verify `pnpm build --filter @fennec/mcp-server` produces `dist/mcp-server.mjs`

## T2: Auth & API Client

- [ ] Create `packages/mcp-server/src/auth.ts` — read `FENNEC_TOKEN` from env, validate on startup, fail with clear error if missing
- [ ] Create `packages/mcp-server/src/api-client.ts` — HTTP client wrapping fetch for Fennec API calls (base URL from `FENNEC_API_URL` env var)
- [ ] API client methods: `getContext()`, `listTasks(filters)`, `createTasks(tasks)`, `updateTasks(updates)`, `sendMessage(msg)`, `searchKnowledge(query)`
- [ ] All API calls include `Authorization: Bearer <FENNEC_TOKEN>` header
- [ ] Read `FENNEC_THREAD_ID`, `FENNEC_PROJECT_ID`, `FENNEC_WORKSPACE_ID` from env for context scoping

## T3: Task Tools (create, update, list)

- [ ] Create `packages/mcp-server/src/tools/tasks.ts`
- [ ] `fennec_list_tasks` — accepts filters: `{ status?, sprint?, assignee?, threadId? }`, calls API, returns task list
- [ ] `fennec_create_task` — accepts single `{ title, description, acceptanceCriteria, priority, dependencies, sprint, suggestedModel, type }` or array of same; calls API with batch payload; returns created task(s)
- [ ] `fennec_update_task` — accepts single `{ id, status?, priority?, sprint?, assignee?, output? }` or array of same; calls API with batch payload; returns updated task(s)
- [ ] Validate input schemas using Zod (single item or array accepted for create/update)
- [ ] Return structured JSON responses with clear success/error reporting per item in batch

## T4: Thread & Context Tools (send_message, get_context)

- [ ] Create `packages/mcp-server/src/tools/threads.ts`
- [ ] `fennec_get_context` — no required params; returns current thread, project, workspace, and active sprint info using pre-scoped env vars
- [ ] `fennec_send_message` — accepts `{ threadId?, content }`; defaults `threadId` to `FENNEC_THREAD_ID` env var if not provided; posts message to Fennec API
- [ ] Return structured JSON with thread/project metadata in get_context response

## T5: Knowledge Tool (search_knowledge)

- [ ] Create `packages/mcp-server/src/tools/knowledge.ts`
- [ ] `fennec_search_knowledge` — accepts `{ query }`; searches workspace knowledge base via API; returns relevant results with titles, snippets, and source references
- [ ] Scope search to current workspace using `FENNEC_WORKSPACE_ID` env var

## T6: Testing

- [ ] Create `packages/mcp-server/src/__tests__/tools/tasks.test.ts` — test list, create (single + batch), update (single + batch) with mock API
- [ ] Create `packages/mcp-server/src/__tests__/tools/threads.test.ts` — test get_context and send_message with mock API
- [ ] Create `packages/mcp-server/src/__tests__/tools/knowledge.test.ts` — test search_knowledge with mock API
- [ ] Create `packages/mcp-server/src/__tests__/auth.test.ts` — test token loading, missing token error, API client auth header
- [ ] Test batch input validation (single item, array, empty array, invalid schema)
- [ ] Test env var scoping (FENNEC_THREAD_ID, FENNEC_PROJECT_ID, FENNEC_WORKSPACE_ID)

---

Total Estimate: 3 days
