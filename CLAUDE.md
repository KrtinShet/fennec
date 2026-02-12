# Fennec v2

## Project Overview

Fennec v2 is an AI-native development operating system. It collapses the entire software delivery lifecycle — from conversation to requirements to task execution to deployment — into a single, continuous flow. Threads are the universal entry point where conversations become structured work executed by autonomous agents.

Rebuilding from the terragon-labs reference codebase at `/Users/krtinshet/Development/terragon-labs`.

## Tech Stack

- **Monorepo**: pnpm workspaces + Turborepo
- **Frontend**: Next.js 16, React 19, Tailwind CSS v4, Radix UI / shadcn
- **API**: TBD (likely Hono)
- **Database**: PostgreSQL + Drizzle ORM
- **Realtime**: WebSocket (PartyKit or custom)
- **Agent execution**: Sandboxed (E2B / Daytona / Docker)
- **CLI**: Commander + Ink
- **Language**: TypeScript throughout

## Project Structure

```
fennec-v2/
├── apps/
│   ├── web/          — Next.js frontend (main UI)
│   ├── api/          — Backend API server
│   ├── cli/          — CLI tool (Commander + Ink)
│   └── daemon/       — Background agent execution daemon
├── packages/
│   ├── auth/         — Authentication logic
│   ├── db/           — Database schema & queries (Drizzle ORM)
│   ├── realtime/     — WebSocket / realtime utilities
│   ├── sandbox/      — Sandboxed agent execution
│   ├── types/        — Shared TypeScript types
│   └── utils/        — Shared utility functions
├── containers/
│   └── base/         — Base Docker container for sandboxed execution
├── docs/
│   └── system-design/ — Architecture & system design docs
├── turbo.json
├── pnpm-workspace.yaml
└── tsconfig.json
```

## Conventions

- Use `@fennec/*` package naming
- Exports via `src/index.ts` in each package
- Strict TypeScript (`strict: true`)
- Prettier for formatting
- Path aliases: `@/*` for app-local imports
- Dark-first design, Fennec Orange (`#FF6B2B`) accent

## Key Commands

```bash
pnpm dev         # Start all services
pnpm build       # Build all packages and apps
pnpm lint        # Lint all
pnpm typecheck   # Type check all
```

## Architecture Notes

- **Threads** are the universal entry point (conversation → task proposals → execution)
- **Workspaces** provide client/product isolation (scoped projects, threads, tasks, costs, settings)
- **Tasks** execute in cloud sandboxes via the daemon
- **Sprints** are optional time-boxed groupings of tasks
- Real-time updates stream via WebSocket
- Brain agent decomposes missions; worker agents execute tasks in parallel

## Working with This Codebase

- Reference terragon at `/Users/krtinshet/Development/terragon-labs` for patterns
- PRD is at `apps/web/PRD.md`
- System design docs are at `docs/system-design/`
