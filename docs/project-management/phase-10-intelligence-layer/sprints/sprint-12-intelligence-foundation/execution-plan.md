# Sprint 12 - Execution Plan

## Week 1: Context Compiler & Dynamic System Prompt

### Day 1-3: Context Compiler Service (E24-S01)

1. **Create skills resolver** — `apps/api/src/services/skills-resolver.ts` — Fetches active skills for a workspace, applies project-level overrides (same slug = project wins), returns ordered skill list
2. **Create project context builder** — Extracts repo URL, tech stack, directory structure summary, and recent commits from project + repository tables
3. **Create thread context builder** — Extracts current task info, thread summary (for long conversations), and active sprint context
4. **Build context compiler core** — `apps/api/src/services/context-compiler.ts` — Orchestrates skills resolver, project context, and thread context into a single system prompt string
5. **Token budget management** — Configurable max token budget (default: 8000 tokens). Priority order: base identity > skills (rules first) > project context > thread context > knowledge. Truncate lower-priority sections to fit
6. **Wire into TurnProcessor** — Call `compileContext()` in `turn-processor.ts` before building the daemon message. Pass compiled system prompt to daemon
7. **Wire into QueueProcessor** — Same integration in `queue.ts` for task-based execution

### Day 3-5: Dynamic System Prompt Pipeline (E24-S02)

8. **Update daemon message schema** — Add `systemPrompt: z.string().optional()` to `DaemonMessageClaudeSchema` in `packages/daemon/src/shared.ts`
9. **Update adapter types** — Add `systemPrompt?: string` to `AgentSpawnOptions` in `packages/daemon/src/adapter.types.ts`
10. **Update daemon core** — Pass `systemPrompt` from daemon message to `adapter.buildCommand()` in `daemon.ts`
11. **Update Claude adapter** — Replace hardcoded 3-line `systemPrompt` constant with `options.systemPrompt || defaultSystemPrompt` in `--append-system-prompt` flag
12. **Update Gemini adapter** — Equivalent system prompt injection for Gemini CLI
13. **Update Codex adapter** — Equivalent for Codex CLI (may use different flag)
14. **Update Amp adapter** — Equivalent for Amp CLI
15. **Update OpenCode adapter** — Equivalent for OpenCode CLI
16. **API-side message construction** — Ensure `turn-processor.ts` and `queue.ts` include `systemPrompt` field in the daemon message JSON

## Week 2: Harness Detection & Settings

### Day 1-3: Harness Detection & Registry (E25-S01)

17. **Create harness detection utility** — `apps/cli/src/harness/detect.ts` — Scans `$PATH` and known install locations for supported CLI tools (claude, gemini, codex, amp, opencode)
18. **Define harness registry schema** — TypeScript interface for harness metadata: `{ id, name, command, version, capabilities, detectFn }`
19. **Implement harness registry** — Registry pattern with built-in harness definitions and plugin extension point
20. **Add `fennec harness list` command** — CLI command that runs detection and displays available harnesses with version info

### Day 3-5: Settings Backend Persistence (E28-S01)

21. **Add workspace_settings table** — Drizzle schema for key-value workspace settings with JSON value column
22. **Create settings API routes** — `GET/PUT /api/workspaces/:id/settings` endpoints for reading and writing settings
23. **Create settings service** — Business logic for settings CRUD with validation, defaults, and workspace scoping
24. **Migrate frontend settings** — Connect existing frontend settings UI to the new backend API instead of local storage
25. **Add settings cache layer** — In-memory cache with TTL for frequently accessed settings (agent config, workspace preferences)

## Integration & Testing

26. **Context compiler tests** — Test skills resolution (workspace + project overrides), token budget truncation, project context extraction
27. **Dynamic prompt tests** — Verify each adapter passes dynamic system prompt correctly; test fallback to default when no compiled context
28. **Manual E2E verification** — Create workspace skills, send a message in a thread, verify agent receives compiled system prompt with skills and project context
