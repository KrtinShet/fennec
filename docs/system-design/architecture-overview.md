# Architecture Overview

> Reverse-engineered from the **terragon-oss** monorepo (terragon-labs).

## High-Level System Diagram

```
┌──────────────────────────────────────────────────────────────────────┐
│                         USER / BROWSER                               │
│  Next.js Web App (apps/www)  ←──WebSocket──→  PartyKit (apps/broadcast)│
└──────────┬───────────────────────────────────────────┬───────────────┘
           │ Server Actions / API Routes               │ Real-time msgs
           │                                           │
┌──────────▼───────────────────────────────────────────▼───────────────┐
│                      NEXT.JS SERVER (Vercel)                         │
│                                                                      │
│  ┌─────────────┐  ┌──────────────┐  ┌─────────────────────────────┐ │
│  │ Better Auth  │  │ Server       │  │ API Routes                  │ │
│  │ (GitHub,     │  │ Actions      │  │ /api/daemon-event           │ │
│  │  magic link, │  │ (thread ops, │  │ /api/webhooks/github        │ │
│  │  API keys)   │  │  settings)   │  │ /api/webhooks/slack         │ │
│  └─────────────┘  └──────────────┘  │ /api/proxy/{anthropic,      │ │
│                                      │   google, openai, openrouter}│ │
│  ┌─────────────┐  ┌──────────────┐  │ /api/cli/[[...slug]]        │ │
│  │ ORPC CLI    │  │ Stripe       │  └─────────────────────────────┘ │
│  │ Contract    │  │ Billing      │                                   │
│  └─────────────┘  └──────────────┘                                   │
│                                                                      │
│  ┌───────────────────────────────────────────────────────────────┐   │
│  │                    PostgreSQL (Drizzle ORM)                    │   │
│  └───────────────────────────────────────────────────────────────┘   │
└──────────┬───────────────────────────────────────────────────────────┘
           │ Creates & manages sandboxes
           │
┌──────────▼───────────────────────────────────────────────────────────┐
│                       SANDBOX (E2B / Daytona / Docker)               │
│                                                                      │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │  Terragon Daemon (packages/daemon)                             │  │
│  │  - Listens on Unix socket /tmp/terragon-daemon.sock            │  │
│  │  - Spawns AI agent CLIs (Claude Code, Gemini, Codex, etc)      │  │
│  │  - Buffers agent output → POSTs to /api/daemon-event           │  │
│  │  - Retry with exponential backoff                              │  │
│  └────────────────────────────────────────────────────────────────┘  │
│                                                                      │
│  ┌──────────────┐  ┌──────────────┐  ┌─────────────────────────┐    │
│  │ Claude Code  │  │ Gemini CLI   │  │ Codex / Amp / Opencode  │    │
│  │ (primary)    │  │              │  │                         │    │
│  └──────────────┘  └──────────────┘  └─────────────────────────┘    │
│                                                                      │
│  ┌──────────────────────────────────────────────────────────────┐    │
│  │  Git repo clone (blobless) + branch management               │    │
│  └──────────────────────────────────────────────────────────────┘    │
└──────────────────────────────────────────────────────────────────────┘
```

## Apps

| App              | Tech                                   | Purpose                                                    |
| ---------------- | -------------------------------------- | ---------------------------------------------------------- |
| `apps/www`       | Next.js (App Router), React 19, Vercel | Main web app — thread UI, settings, admin, billing         |
| `apps/broadcast` | PartyKit (Cloudflare Workers)          | Stateless WebSocket broadcast server for real-time updates |
| `apps/cli`       | Ink (React CLI), tsup                  | Terminal client for creating/managing threads              |
| `apps/docs`      | Fumadocs (Next.js)                     | Public documentation site                                  |

## Packages

| Package                     | Purpose                                                                                                                    |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `packages/daemon`           | Long-running process inside sandboxes. Spawns AI agent CLIs, buffers output, sends to server.                              |
| `packages/sandbox`          | Sandbox lifecycle: create, setup, git clone, daemon install, hibernate. Provider abstraction (E2B, Daytona, Docker, Mock). |
| `packages/sandbox-image`    | Dockerfile rendering for sandbox base images                                                                               |
| `packages/shared`           | DB schema (Drizzle), model queries, types, broadcast helpers, GitHub App client                                            |
| `packages/agent`            | Agent type definitions (AI models, agents, credentials), proxy utilities, tool call parsing                                |
| `packages/types`            | Shared TypeScript types for broadcast messages and sandbox providers                                                       |
| `packages/env`              | Environment variable validation (per-app and per-package)                                                                  |
| `packages/utils`            | Encryption, error handling, generic retry logic                                                                            |
| `packages/cli-api-contract` | ORPC contract for CLI ↔ server communication                                                                               |
| `packages/mcp-server`       | Built-in MCP server ("terry") for in-sandbox tool use                                                                      |
| `packages/r2`               | Cloudflare R2 storage client (session checkpoints)                                                                         |
| `packages/bundled`          | Pre-bundled daemon + MCP server for deployment                                                                             |
| `packages/transactional`    | Email templates (React Email)                                                                                              |

## Key Design Decisions

### 1. Sandbox-Based Agent Execution

Agents run inside isolated cloud sandboxes (E2B/Daytona), not on the server. This provides:

- Security isolation — untrusted code runs in disposable VMs
- Persistent git state — each thread has its own sandbox with cloned repo
- Multi-agent support — different AI providers (Claude, Gemini, Codex) run as CLI processes

### 2. Daemon as IPC Bridge

The daemon process inside each sandbox acts as a bridge:

- Web server sends commands via Unix socket → Daemon spawns CLI → CLI output is buffered and batched → POSTed back to `/api/daemon-event`
- This decouples the agent execution from the web server and enables reliable message delivery with retry

### 3. PartyKit for Real-Time

PartyKit (Cloudflare Workers + Durable Objects) provides WebSocket rooms:

- **User channel**: Thread status updates, settings changes
- **Sandbox channel**: Terminal PTY streaming (connects browser terminal directly to sandbox)

### 4. Thread ↔ Sandbox 1:1 Mapping

Each thread gets one sandbox with its own git clone. Multiple "thread chats" can exist within a thread (v1 threads), sharing the same sandbox and branch.

### 5. Queue-Based Task Processing

Threads go through a state machine: `draft → queued → booting → working → complete`. Concurrency limits and rate limits are enforced at the queue level.

### 6. Better Auth for Identity

Authentication uses Better Auth with GitHub OAuth as the primary provider, plus magic link email and API key support. Tokens are encrypted at rest.

## Deployment Topology

```
Vercel ──── apps/www (Next.js)
  │
  ├─── PostgreSQL (Neon/Supabase)
  ├─── Cloudflare R2 (session checkpoints)
  ├─── Stripe (billing)
  └─── PostHog (analytics)

Cloudflare Workers ──── apps/broadcast (PartyKit)

E2B / Daytona ──── Sandboxes (per-thread)
  └─── Daemon + Agent CLI processes
```

## Fennec-v2 Reuse Assessment

| Component           | Reuse?   | Notes                                                             |
| ------------------- | -------- | ----------------------------------------------------------------- |
| DB schema patterns  | ✅ Adapt | Core thread/user/settings schema is solid, strip billing/waitlist |
| Daemon architecture | ✅ Lift  | Unix socket → CLI → buffer → POST pattern is excellent            |
| Sandbox abstraction | ✅ Lift  | Provider interface is clean, add new providers as needed          |
| PartyKit broadcast  | ✅ Lift  | Simple and effective real-time pattern                            |
| Better Auth setup   | ✅ Adapt | Good foundation, adjust providers                                 |
| Agent type system   | ✅ Lift  | Multi-agent support is well-designed                              |
| ORPC CLI contract   | ✅ Lift  | Clean contract pattern                                            |
| Stripe billing      | ⚠️ Maybe | Only if fennec-v2 needs billing                                   |
| Admin panel         | ❌ Skip  | Terragon-specific                                                 |
| Slack integration   | ❌ Skip  | Terragon-specific                                                 |
