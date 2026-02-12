# Fennec

> The AI-native development operating system.

Fennec collapses the entire software delivery lifecycle — from a conversation about what to build, through requirements gathering, task execution, and deployment — into a single, continuous flow.

**Describe outcomes. Fennec handles execution.**

## How It Works

```
Conversation → Task Proposals → Agent Execution → Code Review → Shipped
```

1. Start a **Thread** — paste meeting notes, brainstorm an idea, or describe what you need
2. AI extracts requirements and proposes **Tasks** with acceptance criteria
3. Approve tasks — autonomous **Agents** execute them in cloud sandboxes
4. Review diffs, approve PRs, done

## Key Features

- **Threads** — conversations are the universal entry point; the conversation _is_ the spec
- **Workspaces** — isolated contexts per client or product (projects, tasks, costs, settings)
- **Task Board** — kanban, timeline, table, graph, and focus views
- **Sprints** — optional time-boxed execution with AI planning and retrospectives
- **Live Terminal** — watch agents code in real-time, intervene when needed
- **Cost Intelligence** — per-task, per-workspace spend tracking and budget controls
- **Flows** — visual automation pipelines (event triggers → actions)
- **Command Bar** — `⌘K` to do anything in <3 keystrokes

## Tech Stack

| Layer    | Technology                                                   |
| -------- | ------------------------------------------------------------ |
| Frontend | Next.js 16, React 19, Tailwind v4, Radix UI                  |
| API      | Hono                                                         |
| Database | PostgreSQL + Drizzle ORM                                     |
| Realtime | WebSocket (PartyKit)                                         |
| Agents   | Claude, Codex, Gemini — sandboxed via E2B / Daytona / Docker |
| CLI      | Commander + Ink                                              |
| Monorepo | pnpm workspaces + Turborepo                                  |

## Project Structure

```
apps/
  web/        — Next.js dashboard
  api/        — Backend API
  daemon/     — Agent executor (runs in sandboxes)
  cli/        — Command-line tool
packages/
  db/         — Drizzle ORM schema & migrations
  types/      — Shared TypeScript types
  sandbox/    — Sandbox provider abstraction
  auth/       — Authentication
  realtime/   — WebSocket utilities
  utils/      — Shared utilities
```

## Getting Started

```bash
# Install dependencies
pnpm install

# Start all services
pnpm dev

# Build
pnpm build

# Type check
pnpm typecheck
```

## License

Private — all rights reserved.
