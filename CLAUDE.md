# Fennec / AutoDev

AI-native development orchestration platform. Evolving from Fennec (autonomous task executor) into AutoDev (full-lifecycle AI development environment). TypeScript monorepo, pnpm workspaces, Turborepo.

## Architecture

```
apps/
  daemon/                    — Hono server (port 4567), REST + WebSocket
  cli/                       — Commander.js CLI
  web/                       — Next.js 15 + React 19 + TailwindCSS 4 dashboard
packages/
  core/                      — Plugin system (8 slots), EventBus, RemediationEngine, types
  db/                        — Drizzle ORM schema (PostgreSQL 16 + pgvector)
  knowledge/                 — Vector store, OpenAI embeddings, semantic search
  context/                   — Task context building, file scoping
  sdlc/                      — Workflow classification (full AI-DLC vs light)
  shared/                    — Shared utilities
  mcp/                       — MCP server for Claude Code integration (stdio transport)
  dna/                       — Project DNA: types, generator, decay tracking
  context-protocol/          — .autodev-context.json schema, adapters for external tools
  plugins/
    agent-claude-code/       — Claude Code CLI agent (slot: agent)
    workspace-worktree/      — Git worktree isolation (slot: workspace)
    scm-github/              — GitHub PR/CI via `gh` CLI (slot: scm)
    runtime-process/         — Process spawn/kill/stdin/stdout (slot: runtime)
    notifier-desktop/        — Desktop notifications via node-notifier (slot: notifier)
    knowledge-embeddings/    — OpenAI embeddings (slot: knowledge)
    visual-mermaid/          — Mermaid diagram generation (slot: visual)
    tracker-linear/          — Linear issue tracker (slot: tracker)
    tracker-github-issues/   — GitHub Issues tracker (slot: tracker)
    scm-gitlab/              — GitLab integration (slot: scm)
    agent-aider/             — Aider agent (slot: agent)
    agent-codex/             — OpenAI Codex agent (slot: agent)
    runtime-docker/          — Docker container runtime (slot: runtime)
    workspace-branch/        — Branch-based workspace (slot: workspace)
```

## Key Concepts

- **Project DNA** — Machine-readable project fingerprint: tech stack, conventions, architecture patterns, file structure. Generated on project scan, decays over time, re-scanned on drift detection.
- **Context Protocol** — `.autodev-context.json` file standard for any repo. Declares project structure, build commands, test commands, protected paths, and conventions so AI agents can work without guessing.
- **Agent Orchestration** — Dispatch multiple AI agents in parallel with file-scope isolation. Worktree-per-agent prevents merge conflicts. Scheduler: priority-aware, fair-share, max 6 concurrent.
- **Approval Gates** — Human-in-the-loop checkpoints. Task decomposition plans, PR reviews, and dangerous operations require explicit approval before proceeding.
- **Feedback Pipeline** — CI results, code review comments, and test failures feed back into agents. RemediationEngine auto-retries with exponential backoff.
- **Impact Graph** — Tracks which files, modules, and tests are affected by a change. Used for scoping agent work and validating completeness.
- **Context Decay** — Project DNA and cached context expire over time. Staleness triggers re-scan. Prevents agents from working with outdated assumptions.
- **Adaptive Autonomy** — Agents escalate when confidence is low, act independently when confidence is high. GuardrailSpec defines protected paths and approval thresholds.
- **Agent Replay** — Full session recording of agent actions. Enables debugging, auditing, and learning from past executions.

## Tech Stack

- **Runtime**: Node.js >= 22, ESM only (`.js` extensions in imports)
- **Package manager**: pnpm 10 + Turborepo
- **Language**: TypeScript 5.9, strict mode
- **Server**: Hono.js + @hono/node-server + @hono/node-ws
- **Database**: PostgreSQL 16 + pgvector, Drizzle ORM
- **Web**: Next.js 15, React 19, TailwindCSS 4
- **CLI**: Commander.js + chalk
- **Testing**: Vitest 4
- **Embeddings**: OpenAI text-embedding-3-small (1536 dims)

## Development Commands

```bash
# Build
pnpm build                              # Build all packages (Turborepo)
pnpm build --filter @fennec/core        # Build single package
pnpm build --filter='!@fennec/web'      # Build all except web
pnpm typecheck                          # Type-check without emit
pnpm clean                              # Remove all dist/

# Test
pnpm test                               # Run all tests
pnpm test --filter @fennec/core         # Run tests for single package

# Dev
pnpm dev                                # Start all in dev mode
pnpm dev --filter @fennec/daemon        # Start daemon in dev mode

# Database
docker compose up -d                    # Start PostgreSQL (pgvector)
cd packages/db && pnpm drizzle-kit push # Push schema to DB
cd packages/db && pnpm drizzle-kit generate  # Generate migration
# Default: DATABASE_URL=postgresql://fennec:fennec@localhost:5432/fennec

# Daemon
node apps/daemon/dist/server.js         # Start daemon (after build)
curl http://localhost:4567/api/health    # Health check
```

## CLI Commands

| Command | Description |
|---------|-------------|
| `fennec daemon` | Start/stop/status of the background daemon |
| `fennec project` | Create, list, scan projects |
| `fennec task` | Create, list, update, import tasks |
| `fennec agent` | List, kill, send messages to agents |
| `fennec code` | Execute a task via the agent pipeline |
| `fennec status` | Show system status and active agents |
| `fennec intent` | Describe a feature; AI decomposes into tasks |
| `fennec steer` | Redirect a running agent mid-execution |
| `fennec attention` | Flag files/areas for agent focus |
| `fennec timeline` | View execution history and agent sessions |
| `fennec chat` | Interactive chat with project-aware AI |
| `fennec init` | Initialize a project with `.autodev-context.json` |
| `fennec dashboard` | Open the web dashboard |

## Conventions

### Code patterns
- TypeScript strict mode — no `any`, `noUnusedLocals`, `noUnusedParameters`, `noUncheckedIndexedAccess`
- ESM only — `"type": "module"`, use `.js` extensions in imports, target ES2024, module Node16
- Services use factory functions with dependency injection (prefer over classes when state is simple)
- Stores are interface-based (duck typing) with Drizzle ORM implementations in `apps/daemon/src/stores/`
- Routes are Hono handlers returning JSON; validate input at API boundaries with Zod
- EventBus for all cross-service communication — typed events with wildcard support (`task.*`, `agent.*`, `ci.*`, `review.*`)
- All DB access through Drizzle ORM — schema in `packages/db/src/schema.ts`
- No default exports except plugin modules (which export `default` for loader compatibility)
- Error classes: `FennecError` (base), `PluginError` (plugin-specific) in `packages/core/src/errors.ts`
- Barrel exports via `index.ts` in every package
- Use `void` prefix for fire-and-forget promises: `void this.tick()`

### Plugin architecture — 8 slots
Every integration is a plugin implementing one of: `agent`, `runtime`, `workspace`, `scm`, `tracker`, `notifier`, `knowledge`, `visual`. Plugins export `{ manifest, create }` conforming to `PluginModule<T>`. Required slots: agent, runtime, workspace.

### Testing
- Vitest 4 for all tests
- Run tests for affected packages before committing: `pnpm test --filter @fennec/<package>`
- Never modify test files without human approval

### Commit conventions
- Conventional commits: `feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`
- Keep messages concise (1-2 sentences)
- Do not commit `.env` files or secrets
- Do not add `Co-Authored-By` lines to commit messages
- Always build before committing: `pnpm build --filter='!@fennec/web'`

## Database

Schema in `packages/db/src/schema.ts`. All new tables go here.

Key tables: `projects`, `tasks`, `task_groups`, `task_dependencies`, `agent_sessions`, `agent_messages`, `knowledge_entries`, `knowledge_embeddings` (pgvector), `decisions`, `diagrams`, `workflows`, `events`, `cost_events`, `ideas`, `proposals`, `elaboration_rounds`, `elaboration_questions`, `elaboration_answers`, `workflow_instances`.

## Critical Rules

1. **Never modify `packages/core/src/types.ts` without explicit approval** — single source of truth for all plugin interfaces. Changes here break every plugin.
2. **Never modify test files without human approval.**
3. **Follow existing patterns for new code** — match the style and structure of adjacent files.
4. **Protected paths in GuardrailSpec must be respected** — agents must not touch files listed as protected.
5. **All new tables go in `packages/db/src/schema.ts`** — no schema definitions outside this file.
6. **No in-memory fallback stores** — if the DB is unavailable, routes don't mount.
7. **Build before committing** — `pnpm build --filter='!@fennec/web'` must pass.
8. **Keep changes scoped** — don't refactor unrelated code when implementing a task.

## Autonomous Execution

When running as a dispatched agent or with `--dangerously-skip-permissions`:

### Task execution flow
1. Read the task description and acceptance criteria
2. Explore relevant code to understand current state
3. Implement changes within assigned file scope
4. Build: `pnpm build --filter='!@fennec/web'`
5. Test: `pnpm test --filter @fennec/<affected-package>`
6. Commit with conventional commit message
7. Verify it works end-to-end (see below)
8. Report completion

### Last-mile delivery
You own the full loop. Writing code is not done — it's done when it works.

- Build passes
- Tests pass
- Daemon restarted if you changed daemon source files
- API endpoints hit with curl to verify responses
- If something doesn't work, fix it — don't report it as a known issue

### Common gotchas
- `tsx` doesn't hot-reload — restart daemon after source changes
- Strip `CLAUDECODE` env var when spawning `claude` CLI from within a Claude Code session
- Kill old processes before starting new ones: `lsof -ti :4567`
- Stale PID at `~/.fennec/daemon.pid` — verify process is alive
- Use `pnpm exec turbo run build --filter="!@fennec/web"` for proper shell escaping

## Agent Teams

For parallel work: each agent gets a specific package/task with non-overlapping file scopes. `packages/core/src/types.ts` is read-only for all agents. Team lead coordinates, resolves merge conflicts, does final build verification.
