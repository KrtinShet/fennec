# Sprint 14 - Execution Plan

## Week 5: Skills System

### Day 1-3: Skills Schema & API (E26-S01)

1. **Add skills table to Drizzle schema** — `packages/db/src/schema/skills.ts` with fields: `id`, `workspaceId`, `projectId` (nullable for workspace-level), `name`, `slug`, `type` (instruction/rule/template), `content` (markdown), `isActive`, `sortOrder`, `createdAt`, `updatedAt`
2. **Create skills service** — `apps/api/src/services/skills.ts` with CRUD operations: `createSkill`, `getSkills`, `updateSkill`, `deleteSkill`, `reorderSkills`
3. **Create skills API routes** — `apps/api/src/routes/skills.ts`:
   - `GET /api/workspaces/:workspaceId/skills` — List all skills for workspace
   - `POST /api/workspaces/:workspaceId/skills` — Create skill
   - `PUT /api/workspaces/:workspaceId/skills/:skillId` — Update skill
   - `DELETE /api/workspaces/:workspaceId/skills/:skillId` — Delete skill
   - `PUT /api/workspaces/:workspaceId/skills/reorder` — Reorder skills
4. **Add skills query hooks** — `apps/web/src/api/skills.ts` with TanStack Query hooks following existing patterns

### Day 3-5: Skills Injection into Agent Prompts (E26-S02)

5. **Build skills resolver** — Service function that resolves the active skills for a given workspace + optional project context, respecting override hierarchy (project skills override workspace skills with same slug)
6. **Wire skills resolver into context compiler** — Integrate with `context-compiler.ts` from E24-S01 so skills are compiled into the `## Rules` and `## Instructions` sections of the system prompt
7. **Skills token budget** — Enforce a configurable max token budget for skills injection (default: 4000 tokens within the overall 8000 budget). Rules get priority over instructions
8. **Skills hot-reload** — When skills are updated via API, invalidate any cached skills in the context compiler so next agent invocation gets fresh skills

## Week 6: Skills UI & MCP Server

### Day 1-3: Skills Management UI (E26-S03) + MCP Server Package (E27-S01, parallel)

9. **Skills settings page** — New tab in workspace settings: `/settings/skills`. List view with drag-to-reorder, active/inactive toggle, edit/delete actions
10. **Skill editor component** — Markdown editor (reuse existing markdown components) with live preview for skill content
11. **Skill templates** — Pre-built skill templates (e.g., "Code Style", "Testing Requirements", "Architecture Guidelines") users can start from
12. **Project-level skill overrides** — In project settings, allow overriding workspace skills or adding project-specific ones
13. **Scaffold MCP server package** — `packages/mcp-server/` with `package.json`, TypeScript config, `@modelcontextprotocol/sdk` dependency, esbuild bundler
14. **Implement 6 MCP tools** — Following the lean tool set:
    - `fennec_get_context` — Current thread, project, workspace, active sprint
    - `fennec_list_tasks` — Query tasks with filters (status, sprint, threadId)
    - `fennec_create_task` — Create single task or batch array (title, description, acceptance criteria, priority, dependencies, sprint, type)
    - `fennec_update_task` — Update single task or batch array (status, priority, sprint, output)
    - `fennec_send_message` — Post message to current or specified thread
    - `fennec_search_knowledge` — Search workspace knowledge base
15. **MCP auth module** — Read `FENNEC_TOKEN` from env, validate on startup, use for all API calls
16. **MCP API client** — HTTP client to Fennec API with scoping via `FENNEC_THREAD_ID`, `FENNEC_PROJECT_ID`, `FENNEC_WORKSPACE_ID` env vars
17. **Bundle to .mjs** — esbuild config that produces single `mcp-server.mjs` file (same pattern as daemon)

### Day 3-5: Sandbox MCP Deployment (E27-S02)

18. **Deploy MCP binary to sandbox** — Update `packages/sandbox/src/setup.ts` to copy `mcp-server.mjs` to `/opt/fennec/` in the sandbox filesystem
19. **Update base Dockerfile** — Add `COPY mcp-server.mjs /opt/fennec/` to `containers/base/Dockerfile`
20. **Daemon MCP config generation** — In `daemon.ts`, before calling `adapter.buildCommand()`, write MCP config JSON to `/tmp/fennec-mcp-config-<id>.json` with pre-scoped env vars
21. **Update daemon shared schema** — Add `mcpConfigPath: z.string().optional()` to `DaemonMessageClaudeSchema`
22. **Adapter MCP passthrough** — Ensure all adapters pass `--mcp-config` flag when `mcpConfigPath` is provided in spawn options

## Integration & Testing

23. **Skills injection tests** — Verify skills appear in compiled system prompts, project overrides work, token budget enforced
24. **MCP tool tests** — Test each of the 6 tools with mock API responses; test batch create/update
25. **Sandbox deployment test** — Verify MCP binary exists in sandbox, daemon writes valid config, agent can call tools
26. **Manual verification** — Create workspace skills, trigger a task in sandbox, verify agent's system prompt includes skills AND agent can call `fennec_create_task` via MCP
