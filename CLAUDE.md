# Fennec v3

Autonomous AI development orchestrator — TypeScript monorepo.

## Project Structure

```
apps/
  daemon/     — Hono.js background server (port 4567), REST + WebSocket
  web/        — React 19 + Vite + TailwindCSS dashboard
  cli/        — Commander.js CLI (`fennec daemon|project|task|agent`)
packages/
  core/       — EventBus, PluginLoader, RemediationEngine, types
  db/         — Drizzle ORM schema (PostgreSQL 16 + pgvector)
  knowledge/  — Vector store, OpenAI embeddings, semantic search, context compiler
  sdlc/       — Adaptive workflow engine (full AI-DLC vs light)
  shared/     — Shared utilities
  mcp/        — MCP server for Claude Code integration (planned)
  plugins/
    agent-claude-code/    — Claude Code CLI agent (slot: agent)
    workspace-worktree/   — Git worktree isolation (slot: workspace)
    scm-github/           — GitHub PR/CI via `gh` CLI (slot: scm)
    runtime-process/      — Process runtime (slot: runtime) [stub]
    notifier-desktop/     — Desktop notifications (slot: notifier) [stub]
```

## Critical Rules

### DO NOT modify `packages/core/src/types.ts`
This is the **single source of truth** for all plugin interfaces. All 8 plugin slots, their interfaces, and shared types are defined here. Any change here breaks every plugin. Discuss changes before touching this file.

### Build before committing
Always run `pnpm build --filter='!@fennec/web'` (or full `pnpm build`) before committing. TypeScript strict mode is on with `noUnusedLocals`, `noUnusedParameters`, and `noUncheckedIndexedAccess`.

### Plugin architecture — 8 slots
Every integration is a plugin implementing one of: `agent`, `runtime`, `workspace`, `scm`, `tracker`, `notifier`, `knowledge`, `visual`. Plugins export `{ manifest, create }` conforming to `PluginModule<T>`. Required slots: agent, runtime, workspace.

### ESM only
All packages use `"type": "module"`. Use `.js` extensions in imports (e.g., `import { foo } from "./bar.js"`). Target: ES2024, module: Node16.

### No co-authored-by
Do not add `Co-Authored-By` lines to commit messages.

### Commit conventions
Use conventional commits: `feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`. Keep messages concise (1-2 sentences). Do not commit `.env` files or secrets.

## Tech Stack

- **Runtime**: Node.js >= 22
- **Package manager**: pnpm 10 + Turborepo
- **Language**: TypeScript 5.9, strict mode
- **Server**: Hono.js + @hono/node-server + @hono/node-ws
- **Database**: PostgreSQL 16 + pgvector, Drizzle ORM
- **Web**: React 19, Vite 6, TailwindCSS 4
- **CLI**: Commander.js + chalk
- **Testing**: Vitest 4
- **Embeddings**: OpenAI text-embedding-3-small (1536 dims)

## Common Commands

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
pnpm vitest run                         # Run tests once (in a package dir)

# Dev
pnpm dev                                # Start all in dev mode
pnpm dev --filter @fennec/daemon        # Start daemon in dev mode

# Database
docker compose up -d                    # Start PostgreSQL (pgvector)
cd packages/db && pnpm drizzle-kit push # Push schema to DB
cd packages/db && pnpm drizzle-kit generate  # Generate migration
DATABASE_URL=postgresql://fennec:fennec@localhost:5432/fennec  # Default connection

# Daemon
node apps/daemon/dist/server.js         # Start daemon (after build)
curl http://localhost:4567/api/health    # Health check
```

## API Endpoints

```
GET    /api/health              — Health check (no auth)
GET    /api/projects            — List projects
GET    /api/projects/:id        — Get project
POST   /api/projects            — Create project { name, path }
GET    /api/tasks               — List tasks (?projectId=X&status=Y)
GET    /api/tasks/:id           — Get task
POST   /api/tasks               — Create task { projectId, title, description?, priority? }
PATCH  /api/tasks/:id           — Update task (partial)
GET    /api/agents              — List active agents
POST   /api/agents/:id/send     — Send message to agent { message }
DELETE /api/agents/:id          — Kill agent
GET    /api/diagrams            — List diagrams (?projectId=X)
GET    /api/diagrams/:id        — Get diagram
POST   /api/diagrams            — Create diagram { projectId, title, type, content }
PATCH  /api/diagrams/:id        — Update diagram (partial)
DELETE /api/diagrams/:id        — Delete diagram
WS     /ws/events               — Real-time event stream
```

## Key Patterns

### EventBus
Typed events with wildcard support. All cross-component communication goes through the bus. Events: `task.*`, `agent.*`, `ci.*`, `review.*`, `pr.*`, `knowledge.*`, `notification.*`.

### Plugin loading
```ts
const loader = new PluginLoader();
loader.register(manifest, pluginModule);
const agent = loader.get("agent"); // typed as AgentPlugin
```

### Auto-remediation
RemediationEngine listens for `ci.failed` and `review.commented`, auto-spawns agents to fix issues. Configurable retry limits + exponential backoff.

### SDLC engine
`WorkflowEngine` classifies tasks as "full" (idea→elaboration→proposal→task→execute→verify) or "light" (task→execute→verify) based on tags, complexity, and description.

### Daemon server
`createDaemon(overrides?, deps?)` returns the Hono app + lifecycle + scheduler. Stores are injectable (DrizzleProjectStore, DrizzleTaskStore, PluginAgentManager). WebSocket at `/ws/events` streams all EventBus events with subscription filtering. Routes mount conditionally — only when real stores are available.

### Store pattern
All stores wrap Drizzle ORM queries. Located in `apps/daemon/src/stores/`. Each implements the interface expected by its route module. Never use in-memory fallbacks — routes simply don't mount without real stores.

## Database

Schema in `packages/db/src/schema.ts`. 12 tables:
- `projects`, `tasks`, `task_dependencies`
- `agent_sessions`, `agent_messages`
- `knowledge_entries`, `knowledge_embeddings` (pgvector)
- `decisions`, `diagrams`, `workflows`
- `events`, `cost_events`

Diagram types: `mermaid`, `flow`, `architecture`, `flowchart`, `sequence`, `classDiagram`, `erDiagram`, `stateDiagram`, `c4`.

## Code Style

- No default exports except plugin modules (which export `default` for loader compatibility)
- Prefer factory functions over classes when state is simple
- Error classes: `FennecError` (base), `PluginError` (plugin-specific) in `packages/core/src/errors.ts`
- All async handlers must be error-isolated (try/catch per handler, never let one crash others)
- Use `void` prefix for fire-and-forget promises: `void this.tick()`
- Barrel exports via `index.ts` in every package
- Validate user input at API boundaries (route handlers). Trust internal code.
- Use Zod for schema validation where applicable

## Autonomous Execution Rules

When running with `--dangerously-skip-permissions` or as a dispatched agent:

### Always do
- Run `pnpm build --filter='!@fennec/web'` before committing to verify TypeScript compiles
- Run tests for the package you modified: `pnpm test --filter @fennec/<package>`
- Use `.js` extensions in all TypeScript imports
- Validate your changes don't break existing API contracts
- Create a new git branch for your work if instructed
- Keep changes scoped to the assigned task — don't refactor unrelated code

### Never do
- Modify `packages/core/src/types.ts` without explicit approval
- Force push to any branch
- Commit `.env`, credentials, or secrets
- Add `Co-Authored-By` to commits
- Delete or rename existing API routes without migration
- Add in-memory fallback stores — if the DB isn't available, routes shouldn't mount
- Skip the build step before committing

### Task execution flow (for agents implementing tasks)
1. Read the task description and acceptance criteria
2. Explore relevant code to understand the current state
3. Implement the changes
4. Build: `pnpm build --filter='!@fennec/web'`
5. Test: `pnpm test --filter @fennec/<affected-package>`
6. Commit with conventional commit message
7. Report completion

## Agent Teams

When using agent teams for parallel work:
- Create team with `TeamCreate`, spawn teammates with `Task` tool using `team_name`
- Each agent gets a specific package/task — avoid overlapping file access
- `packages/core/src/types.ts` is read-only for all agents
- Agents should verify their builds pass before reporting completion
- Team lead coordinates, resolves merge conflicts, does final build verification

## Chorus Integration

Project managed via Chorus AI-DLC at localhost:3000:
- Project UUID: `f3e78bb5-67ba-4960-818c-9540437ee986`
- Agent: `test-key` (dev@chorus.local / chorus123 for web UI)
- Use `/review` skill to update Chorus task status after completing work

## MVP Task Map (T19-T35)

### Tier 1: Execution Pipeline (high priority)
- **T19**: Agent Context Builder — compile task+project into agent prompt
- **T21**: Agent Output Parser + Cost Tracking — parse JSONL, extract costs
- **T20**: Task Executor (depends: T19, T21) — worktree→agent→commit→PR pipeline
- **T22**: Retry & Failure Handling (depends: T20) — retry once, then fail

### Tier 1: MCP Server (high priority, parallel with execution)
- **T23**: MCP Server Scaffolding — @fennec/mcp with stdio transport
- **T24**: MCP Project Context tools (depends: T23)
- **T25**: MCP Task Management tools (depends: T23)
- **T26**: MCP Agent Orchestration tools (depends: T23, T20)
- **T27**: MCP Knowledge & Decisions tools (depends: T23)
- **T28**: MCP Status Reporting tools (depends: T23)

### Tier 2: Scanner + Import (medium priority)
- **T29**: Deep Project Scanner — tech stack, config, CLAUDE.md detection
- **T30**: Task Import — markdown + YAML to DB tasks

### Tier 3: Web UI Polish (low priority)
- **T31**: Command Bar (Cmd+K) — global command palette
- **T32**: Settings View — full UI config
- **T33**: Cost Tracking Dashboard (depends: T21)
- **T34**: Dashboard Polish (depends: T31, T33)

### T35: CLAUDE.md Update — this file (done)
