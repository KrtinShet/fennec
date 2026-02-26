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
  plugins/
    agent-claude-code/    — Claude Code CLI agent (slot: agent)
    workspace-worktree/   — Git worktree isolation (slot: workspace)
    scm-github/           — GitHub PR/CI via `gh` CLI (slot: scm)
    runtime-process/      — Process runtime (slot: runtime)
    notifier-desktop/     — Desktop notifications (slot: notifier)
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
pnpm build                              # Build all packages (Turborepo)
pnpm build --filter @fennec/core        # Build single package
pnpm build --filter='!@fennec/web'      # Build all except web
pnpm test --filter @fennec/core         # Run tests for core
pnpm typecheck                          # Type-check without emit
pnpm clean                              # Remove all dist/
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
`createDaemon(overrides?, deps?)` returns the Hono app + lifecycle + scheduler. Stores are injectable (DrizzleProjectStore, DrizzleTaskStore, PluginAgentManager). WebSocket at `/ws/events` streams all EventBus events with subscription filtering.

## Database

Schema in `packages/db/src/schema.ts`. 12 tables:
- `projects`, `tasks`, `task_dependencies`
- `agent_sessions`, `agent_messages`
- `knowledge_entries`, `knowledge_embeddings` (pgvector)
- `decisions`, `diagrams`, `workflows`
- `events`, `cost_events`

Migrations: `pnpm drizzle-kit generate` then `pnpm drizzle-kit migrate`

## Code Style

- No default exports except plugin modules (which export `default` for loader compatibility)
- Prefer factory functions over classes when state is simple
- Error classes: `FennecError` (base), `PluginError` (plugin-specific) in `packages/core/src/errors.ts`
- All async handlers must be error-isolated (try/catch per handler, never let one crash others)
- Use `void` prefix for fire-and-forget promises: `void this.tick()`
- Barrel exports via `index.ts` in every package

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
