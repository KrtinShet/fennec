# Fennec v3

Autonomous AI development orchestrator — TypeScript monorepo.

## Project Structure

```
apps/
  daemon/     — Hono.js background server (port 4567), REST + WebSocket
  web/        — Next.js 15 + React 19 + TailwindCSS dashboard
  cli/        — Commander.js CLI (`fennec daemon|project|task|agent`)
packages/
  core/       — EventBus, PluginLoader, RemediationEngine, types
  db/         — Drizzle ORM schema (PostgreSQL 16 + pgvector)
  knowledge/  — Vector store, OpenAI embeddings, semantic search, context compiler
  sdlc/       — Adaptive workflow engine (full AI-DLC vs light)
  shared/     — Shared utilities
  mcp/        — MCP server for Claude Code integration (5 tools, code-mode pattern, stdio transport)
  plugins/
    agent-claude-code/    — Claude Code CLI agent (slot: agent)
    workspace-worktree/   — Git worktree isolation (slot: workspace)
    scm-github/           — GitHub PR/CI via `gh` CLI (slot: scm)
    runtime-process/      — Process runtime (slot: runtime)
    notifier-desktop/     — Desktop notifications via node-notifier (slot: notifier)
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
- **Web**: Next.js 15, React 19, TailwindCSS 4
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
POST   /api/tasks               — Create task { projectId, title, description?, priority?, groupId? }
PATCH  /api/tasks/:id           — Update task (partial)
GET    /api/agents              — List active agents
POST   /api/agents/:id/send     — Send message to agent { message }
DELETE /api/agents/:id          — Kill agent
GET    /api/diagrams            — List diagrams (?projectId=X)
GET    /api/diagrams/:id        — Get diagram
POST   /api/diagrams            — Create diagram { projectId, title, type, content }
PATCH  /api/diagrams/:id        — Update diagram (partial)
DELETE /api/diagrams/:id        — Delete diagram
GET    /api/costs               — List cost events (?projectId=X)
GET    /api/costs/summary       — Aggregate cost summary
GET    /api/costs/breakdown     — Per-task cost breakdown
GET    /api/decisions           — List decisions (?projectId=X)
POST   /api/decisions           — Log decision { projectId, title, rationale, alternatives? }
GET    /api/knowledge/search    — Semantic search (?q=X&projectId=Y&limit=Z)
GET    /api/events              — List events (?projectId=X&type=Y&limit=Z)
POST   /api/events              — Create event { type, payload }
POST   /api/tasks/:id/execute   — Execute task via agent pipeline
DELETE /api/tasks/:id/execute   — Cancel running execution
GET    /api/tasks/:id/execute/status — Get execution status
POST   /api/projects/:id/scan   — Deep-scan project for tech stack
POST   /api/tasks/import        — Import tasks from markdown/YAML { projectId, format, content }
GET    /api/ideas               — List ideas (?projectId=X&status=Y)
POST   /api/ideas               — Create idea { projectId, title, description }
PATCH  /api/ideas/:id           — Update idea (partial)
DELETE /api/ideas/:id           — Delete idea
POST   /api/ideas/:id/elaborate — Start elaboration round { questions }
GET    /api/ideas/:id/elaboration — Get elaboration rounds
POST   /api/ideas/:id/elaboration/:roundId/answer — Answer elaboration question
GET    /api/proposals           — List proposals (?ideaId=X&status=Y)
POST   /api/proposals           — Create proposal { ideaId, title, content }
PATCH  /api/proposals/:id       — Update proposal (partial)
POST   /api/proposals/:id/submit  — Submit proposal for review
POST   /api/proposals/:id/approve — Approve proposal
POST   /api/proposals/:id/reject  — Reject proposal { reason }
GET    /api/workflows           — List workflow instances
GET    /api/workflows/:id       — Get workflow instance
GET    /api/workflows/task/:taskId — Get workflow by task ID
POST   /api/workflows/:id/step/:step/complete — Complete workflow step
POST   /api/workflows/:id/step/:step/skip     — Skip workflow step
GET    /api/task-groups         — List task groups (?projectId=X&status=Y)
GET    /api/task-groups/:id     — Get task group with tasks
POST   /api/task-groups         — Create task group { projectId, title, description? }
PATCH  /api/task-groups/:id     — Update task group (partial)
POST   /api/task-groups/:id/tasks — Add task to group { taskId }
DELETE /api/task-groups/:id/tasks/:taskId — Remove task from group
POST   /api/task-groups/:id/execute — Execute group (sequential, one PR)
DELETE /api/task-groups/:id     — Delete task group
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
`createDaemon(overrides?, deps?)` returns the Hono app + lifecycle + scheduler. Stores are injectable (DrizzleProjectStore, DrizzleTaskStore, DrizzleIdeaStore, DrizzleProposalStore, DrizzleElaborationStore, DrizzleWorkflowStore, PluginAgentManager, etc.). WebSocket at `/ws/events` streams all EventBus events with subscription filtering. Routes mount conditionally — only when real stores are available.

### Store pattern
All stores wrap Drizzle ORM queries. Located in `apps/daemon/src/stores/`. Each implements the interface expected by its route module. Never use in-memory fallbacks — routes simply don't mount without real stores.

## Database

Schema in `packages/db/src/schema.ts`. 19 tables:
- `projects`, `tasks`, `task_groups`, `task_dependencies`
- `agent_sessions`, `agent_messages`
- `knowledge_entries`, `knowledge_embeddings` (pgvector)
- `decisions`, `diagrams`, `workflows`
- `events`, `cost_events`
- `ideas`, `proposals`, `elaboration_rounds`, `elaboration_questions`, `elaboration_answers`, `workflow_instances`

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
7. **Verify it actually works** (see Last-Mile Delivery below)
8. Report completion

## Last-Mile Delivery

**You own the full loop. Writing code is not done. It's done when it works.**

After implementing any change — feature, bug fix, refactor — you MUST verify it works end-to-end before telling the user it's finished. Never hand the user a checklist of manual verification steps. That's your job.

### Verification checklist (do all that apply)

1. **Build passes** — `pnpm exec turbo run build --filter="!@fennec/web"`
2. **Tests pass** — `pnpm test --filter @fennec/<affected-packages>`
3. **Daemon restart if needed** — If you changed daemon source files:
   - Check if daemon is running: `curl -s http://localhost:4567/api/health`
   - Kill old process: `kill $(lsof -ti :4567 | head -1)` (wait for port release)
   - Start fresh: `cd apps/daemon && node ../daemon/dist/server.js` (or ask user to restart their dev terminal)
   - Verify health: `curl -s http://localhost:4567/api/health`
4. **API smoke test** — If you changed routes, hit them with curl and verify responses
5. **Streaming/SSE/WS** — If you changed real-time features, connect to the stream and verify events flow
6. **Process spawning** — If you changed agent/process code, spawn one and verify it runs (check PID, stdout, exit)

### Common gotchas to check proactively

- **tsx doesn't hot-reload** — If the daemon runs via `tsx src/server.ts`, changes to source files are NOT picked up until restart
- **CLAUDECODE env var** — Spawning `claude` CLI from within a Claude Code session fails unless `CLAUDECODE` is stripped from the child env
- **Port conflicts** — Kill old processes before starting new ones: `lsof -ti :4567`
- **Stale PID files** — `~/.fennec/daemon.pid` may have a dead PID
- **Built dist vs source** — Know which the daemon is running from. `ps -p <pid> -o command` tells you
- **pnpm turbo filter escaping** — Use `pnpm exec turbo run build --filter="!@fennec/web"` not `pnpm build --filter='!@fennec/web'` (shell escaping issues with `!`)

### What "done" looks like

- The code compiles
- The tests pass
- The running system reflects the change (daemon restarted if needed)
- You've hit the affected endpoints/features and confirmed the output is correct
- If something doesn't work, you fix it — you don't report it as a known issue for the user to deal with

## Agent Teams

When using agent teams for parallel work:
- Create team with `TeamCreate`, spawn teammates with `Task` tool using `team_name`
- Each agent gets a specific package/task — avoid overlapping file access
- `packages/core/src/types.ts` is read-only for all agents
- Agents should verify their builds pass before reporting completion
- Team lead coordinates, resolves merge conflicts, does final build verification

## Fennec Self-Management

This project is managed by Fennec itself. The daemon runs at `http://localhost:4567` with 5 MCP tools available via the `fennec` MCP server (code-mode pattern — `fennec_execute` replaces 25+ individual tools).

### Workflow for tasks
- Use `fennec_create_task` to create tasks, `fennec_update_task` to update status
- Use `fennec_execute_task` to dispatch agents for automated execution
- Use `fennec_report_status` to report progress on in-flight work
- Use `fennec_log_decision` to record architectural decisions
- Use `fennec_search_knowledge` to query past decisions and context

### SDLC workflow (for larger features)
- Create an idea with `fennec_create_idea`
- Elaborate with `fennec_start_elaboration` → `fennec_answer_elaboration`
- Formalize with `fennec_create_proposal` → `fennec_submit_proposal` → `fennec_approve_proposal`
- Tasks are created from approved proposals and executed via the agent pipeline

### Quick reference
- List projects: `fennec_list_projects`
- Health check: `fennec_ping`
- Activity feed: `fennec_get_activity`

## Product Direction — Intent-to-Parallel-Execution Loop

The core product loop Fennec must deliver:

```
User: "Add user authentication to the API"
  → Fennec scans codebase, decomposes into parallelizable tasks
  → User reviews/approves task list (10 seconds)
  → Fennec dispatches all independent tasks in parallel
  → User receives PRs to review
```

### What exists (complete)
- Execution pipeline: workspace → context → agent → verify → commit → PR
- Runtime plugin: process spawn/kill/stdin/stdout abstraction
- Worktree isolation: each agent gets its own branch
- Task groups: multi-task → single PR
- Scheduler: priority-aware, fair-share, max 6 concurrent agents
- Self-healing: PRMonitor + RemediationEngine for CI failures
- Knowledge loop: semantic search, context injection from past work
- MCP tools: 5 tools for full control from Claude Code CLI
- SDLC engine: idea → elaboration → proposal → task workflow

### What's missing (build next)
**AI-powered task decomposition.** The gap between "I want feature X" and "4 agents are running" is entirely manual today. The user must:
1. Think through how to split the work
2. Manually create each task
3. Manually create a task group
4. Manually trigger execution

### The decomposer must
1. Take an intent string + projectId
2. Scan the project (scanner already exists)
3. Read CLAUDE.md, directory structure, key files for context
4. Call Claude to produce a task list where:
   - Each task has non-overlapping file scopes (prevents merge conflicts)
   - Dependencies are explicit (what can parallelize vs what's sequential)
   - Each task has clear acceptance criteria
5. Return the plan for user approval (not auto-execute)
6. On approval: create tasks + task group + dispatch parallel batches

### Key constraint: file-level isolation
Two parallel agents editing the same file = merge conflicts = failure. The decomposer must assign each task a file scope (directories or specific files) and instruct agents to stay within their scope. This is the hard problem — not execution, but decomposition that guarantees non-overlapping work.

### Implementation approach
- New service: `TaskDecomposer` in `apps/daemon/src/services/`
- New MCP method: `fennec.decompose({ projectId, intent, strategy })` via `fennec_execute`
- New API route: `POST /api/projects/:id/decompose` with `{ intent, strategy? }`
- Strategy options: `"parallel"` (maximize concurrency), `"sequential"` (dependency chain), `"auto"` (AI decides)
- Returns: task list with file scopes, dependency graph, parallel groups
- Approval flow: user reviews → confirms → tasks created + dispatched

## MVP Task Map (T19-T38) — All Complete

All MVP tasks are implemented and tested. 333+ tests passing across daemon, MCP, and notifier packages.

### Execution Pipeline
- **T19**: Agent Context Builder (done)
- **T20**: Task Executor pipeline (done)
- **T21**: Agent Output Parser + Cost Tracking (done)
- **T22**: Retry & Failure Handling (done)

### MCP Server (5 tools — code-mode pattern)
- **T23-T28**: MCP scaffolding, consolidated via code-mode (done)

### Scanner + Import
- **T29**: Deep Project Scanner (done)
- **T30**: Task Import — markdown + YAML (done)

### Web UI
- **T31**: Command Bar (done)
- **T32**: Settings View (done)
- **T33**: Cost Tracking Dashboard (done)
- **T34**: Dashboard Polish (done)

### SDLC + Notifications (Chorus Replacement)
- **T36**: SDLC wiring — ideas/proposals/elaboration/workflows schema, stores, routes (done)
- **T37**: MCP SDLC tools — 10 tools for full workflow via Claude Code (done)
- **T38**: Desktop notifier plugin via node-notifier (done)
