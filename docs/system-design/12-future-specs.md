# 12. Future Specifications

> Deferred and proposed features that have not yet been implemented. These specs serve as reference designs for future development when prerequisites are met.

---

## Flow Editor

> Deferred per [ADR-001](../adr/ADR-001-defer-flow-editor.md).
> Related epic: [E43 — Flow Editor Strategic Deferral](../project-management/phase-12-re-architecture/epics/epic-43-flow-editor-deferral/README.md)

### Purpose

The Flow Editor is a visual workflow builder that lets users define repeatable, multi-step automation pipelines. Flows complement threads by handling structured, recurring processes where the execution path is known in advance — CI/CD orchestration, onboarding sequences, scheduled maintenance, and approval-gated deployments.

### Core Features

- **Node-based visual editor** — Drag-and-drop canvas for composing workflow graphs
- **Trigger configuration** — Manual, cron/schedule, webhook, and event-driven triggers
- **Action sequencing** — Ordered execution of steps: AI prompts, task creation, thread creation, notifications, API calls
- **Condition branching** — Boolean conditions that route execution down different paths (status checks, output matching, cost thresholds)
- **Approval gates** — Human-in-the-loop checkpoints that pause execution until approved/rejected
- **Run monitoring** — Real-time view of flow execution with step-by-step status, timing, and output inspection
- **Templates** — Pre-built flow templates for common patterns (PR review, deployment, incident response)

### User Stories

1. **As a team lead**, I want to create a flow that triggers on every PR opened, runs a code review agent, and pauses for my approval before merging — so that I can automate review while keeping human oversight.

2. **As a developer**, I want to define a scheduled flow that runs nightly, checks for stale branches, and sends a Slack summary — so that the repo stays clean without manual effort.

3. **As a project manager**, I want to create a flow template for sprint kickoff that creates threads for each epic, assigns tasks, and notifies the team — so that sprint setup is consistent and fast.

4. **As an ops engineer**, I want to build a deployment flow with a staging gate, test verification, and production promotion — so that deployments follow a consistent, auditable process.

5. **As a user**, I want to browse flow templates and instantiate one with my project's config — so that I can start automating without building from scratch.

### Architecture Recommendations

#### Integration with Threads (E38)

Flows should be modeled as **thread templates**. When a flow is triggered:

1. The system creates a new thread with the flow's name and context
2. Each flow step maps to a thread turn or task within that thread
3. The thread provides the conversation history, audit trail, and real-time updates

This unifies the two paradigms: flows define the _structure_, threads provide the _execution context_. Users see flow runs as specialized threads in their thread list.

#### Integration with Agent Protocol (E47)

Flow action nodes that invoke AI (e.g., `ai_step`, `run_task`) should use the agent-agnostic protocol from E47:

- Flow steps send work via the protocol's message format
- The runtime registry resolves which agent handles each step
- Step outputs are captured as protocol response messages
- This ensures flows benefit from any agent backend (Claude, GPT, local models)

#### State Management

The Flow Editor frontend should source all state from the normalized TanStack Query cache established in E46:

- Flow definitions stored server-side, fetched via React Query hooks in `apps/web/src/api/flow.ts`
- Editor canvas state (node positions, zoom, selection) is local component state only
- Flow run status streamed via WebSocket and merged into the query cache
- No Zustand or separate store for flow state

#### Rendering Library

Evaluate `@xyflow/react` (formerly React Flow) as the primary candidate:

- Mature, well-maintained library with React 19 compatibility
- Built-in support for custom nodes, edges, handles, and minimap
- Good performance for graphs up to ~200 nodes
- Alternatives to evaluate: `reactflow` (older API), `elkjs` for auto-layout, custom SVG/Canvas if performance demands exceed xyflow's limits

### Lessons Learned from Partial Implementation

#### What Worked

- **API route structure** — The RESTful API surface (`/projects/:id/flows`, `/flows/:id/runs`, `/flow-runs/:id/steps`) was well-organized. The preserved 501 stubs (E43-S03) retain this contract.
- **Flow engine execution model** — The recursive `executeNode` pattern with edge-following, condition branching, and approval gate pausing was architecturally sound.
- **Approval gate pattern** — The `FlowPausedError` mechanism for suspending execution at human checkpoints was clean and effective.
- **Cron scheduling** — The `calculateNextRun` utility for 5-field cron expressions was correct and well-tested.

#### What Was Problematic

- **Dual UI paradigm** — Having both threads and flows as top-level navigation items confused the UX hierarchy. Users didn't know when to use threads vs. flows for the same job (defining multi-step work).
- **State management complexity** — Flow editor state (canvas, nodes, edges) lived outside the main state management pattern, creating a parallel data flow that was hard to keep in sync.
- **Webhook-to-flow bridge** — The `triggerFlowsFromWebhook` function in `github-webhook.ts` tightly coupled webhook processing to flow execution. Future implementation should use the event bus (E39) instead of direct function calls.
- **Template system** — Flow templates were stored as database rows but lacked versioning, categorization, or a way to update instances when templates changed.

#### API Patterns to Preserve vs. Redesign

| Pattern                               | Verdict  | Notes                                                              |
| ------------------------------------- | -------- | ------------------------------------------------------------------ |
| `/projects/:projectId/flows` CRUD     | Preserve | Clean REST structure                                               |
| `/flows/:id/runs`                     | Preserve | Good for run history                                               |
| `/flow-runs/:id/steps`                | Preserve | Step-level inspection                                              |
| `/flow-approvals/:id/approve\|reject` | Redesign | Should integrate with a general approval system, not flow-specific |
| `/flow-templates`                     | Redesign | Needs versioning, categories, workspace scoping                    |
| Webhook-to-flow bridge                | Redesign | Use event bus instead of direct coupling                           |

### Prerequisites and Dependencies

#### Phase 12 Epics That Must Complete First

| Epic                                        | Why Required                                                         |
| ------------------------------------------- | -------------------------------------------------------------------- |
| E38 — Thread & Execution Context Separation | Flows create threads; thread model must be stable                    |
| E39 — Event-Driven Architecture             | Flow triggers should use the event bus, not direct function calls    |
| E46 — Frontend State Simplification         | Flow editor state must follow the normalized cache pattern           |
| E47 — Agent-Agnostic Protocol               | AI steps in flows must use the protocol for agent-agnostic execution |

#### Minimum Viable Feature Set (v1)

1. Manual trigger only (no cron or webhook triggers in v1)
2. Linear flows only (no condition branching in v1)
3. Three action types: `ai_step`, `create_thread`, `send_notification`
4. Run history with step-level status
5. One approval gate type (simple approve/reject)
6. No templates in v1 (users build flows from scratch)

#### Phased Rollout Strategy

1. **Internal** — Fennec team uses flows to automate its own development processes (sprint setup, PR review, deployment). Validates the UX and catches bugs before external exposure.

2. **Beta** — Selected users get access with a feature flag. Collect feedback on the visual editor UX, template needs, and common automation patterns.

3. **GA** — Full release with templates, all trigger types, condition branching, and comprehensive documentation.

#### Estimated Scope

A full Flow Editor implementation is estimated at 4-6 stories:

1. Flow Editor canvas (visual node editing with xyflow)
2. Flow CRUD + run engine (reactivate API stubs, restore engine logic)
3. Trigger system (manual, cron, webhook, event-driven)
4. Approval gates + notification integration
5. Template system with versioning
6. Run monitoring dashboard

---

## Sandbox Terminal (Live PTY Access)

> Status: **Proposed** | Priority: **High**

### Problem

When the daemon spawns an agent harness (e.g., Claude CLI) inside a sandbox, the agent runs in **pipe mode** — no PTY is allocated:

```
Fennec Daemon (sandbox entrypoint)
  └─ cat prompt.txt | claude -p --output-format stream-json
       ↑ stdin: pipe (prompt file)         ↑ stdout: pipe (JSON events → API)
```

The user has **no way to get an interactive shell** into the sandbox while the agent is working. They cannot:

- Browse the filesystem to see what the agent has changed
- Run `git status` / `git diff` to inspect progress
- Execute commands to help unblock the agent
- Observe build output, test results, or logs in real-time
- Manually intervene when the agent is stuck

The sandbox is a black box until the agent finishes and results are streamed back through the API.

### Why This Matters

| Use Case                 | Value                                                                                                                  |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| **Trust & transparency** | Users need to see what autonomous agents are doing to their codebase in real-time, not just after the fact             |
| **Debugging**            | When an agent gets stuck or loops, the user needs to inspect the sandbox state to understand why                       |
| **Intervention**         | Users should be able to run a quick command (install a dep, fix a config file) to unblock the agent without killing it |
| **Pair programming**     | The highest-value interaction model: agent codes while user monitors and provides real-time guidance                   |
| **Learning**             | Watching the agent work teaches users how it approaches problems                                                       |

This is a **core differentiator** — most agent platforms treat execution as a black box. Live terminal access makes Fennec feel like pair programming, not a fire-and-forget job queue.

### Current Architecture Constraint

```
┌──────────────────────────────────────┐
│          Sandbox (VM/Container)      │
│                                      │
│  ┌──────────────────────┐            │
│  │   Fennec Daemon      │            │
│  │  (node, /home/user/  │            │
│  │   .fennec/daemon.js) │            │
│  │    │                 │            │
│  │    └─ Agent          │ ← pipe     │
│  │      (claude CLI)    │   mode     │
│  └──────────┬───────────┘            │
│             │                        │
│     Unix socket                      │
│  /tmp/fennec-daemon.sock             │
│             │                        │
│  Receives commands from API          │
│  POSTs results to /api/daemon-event  │
│                                      │
│  No shell server running.            │
│  No way to open a second             │
│  interactive session.                │
└──────────────────────────────────────┘
```

The Fennec daemon is the sole entrypoint. It communicates with the API server via HTTP POST (outbound results) and receives commands via a Unix socket at `/tmp/fennec-daemon.sock`. The agent process is its child, using piped stdio. There is no PTY server, no SSH daemon, and no terminal multiplexer running alongside the daemon.

### Proposed Solution

Add a lightweight **WebSocket-to-PTY bridge** that runs alongside the daemon inside the sandbox. The web frontend connects to this bridge to get an interactive terminal.

#### Architecture

```
┌──────────────────────────────────────────┐
│              Sandbox (VM/Container)       │
│                                          │
│  ┌─────────────┐    ┌─────────────────┐  │
│  │ Fennec       │    │  PTY Server     │  │
│  │ Daemon       │    │  (node)         │  │
│  │  (node)      │    │    │            │  │
│  │    │         │    │    └─ /bin/bash │  │
│  │    └─ Agent  │    │      (PTY)      │  │
│  │      (claude)│    │                 │  │
│  └─────────────┘    └────────┬────────┘  │
│                              │ WebSocket  │
└──────────────────────────────┼────────────┘
                               │
                    ┌──────────▼──────────┐
                    │   Fennec API        │
                    │   (WS proxy)        │
                    └──────────┬──────────┘
                               │
                    ┌──────────▼──────────┐
                    │   Web Frontend      │
                    │   (xterm.js)        │
                    └─────────────────────┘
```

#### Components

**1. PTY Server (sandbox-side)**

A minimal Node.js process that:

- Starts alongside the daemon during sandbox setup
- Listens on a local port (e.g., `0.0.0.0:9100`) for WebSocket connections
- On connection: spawns `/bin/bash` with a real PTY (via `node-pty`)
- Relays terminal I/O between the WebSocket and the PTY
- Supports multiple concurrent sessions (user can open several tabs)
- Sets `cwd` to the repo directory by default
- Inherits the sandbox's environment (same env vars the agent has)

```
Location: packages/sandbox/src/pty-server.ts (bundled like daemon)
Installed to: /home/user/.fennec/pty-server.mjs
Started by: installDaemon() during sandbox setup
```

**2. API Proxy**

The Fennec API proxies WebSocket connections to the sandbox's PTY server:

- `GET /api/ws/terminal/:sandboxId` — upgrades to WebSocket
- API authenticates the user (session cookie), resolves sandbox connection info
- Proxies WS frames between frontend and sandbox PTY server
- Handles sandbox provider-specific connectivity (E2B port forwarding, Docker port mapping, Daytona workspace URL)

**3. Frontend Terminal (xterm.js)**

A terminal component in the web UI:

- Uses [xterm.js](https://xtermjs.org/) for terminal rendering
- Connects via WebSocket to `/api/ws/terminal/:sandboxId`
- Full terminal emulation: colors, cursor, scrollback, resize (SIGWINCH)
- Accessible from the thread view while the agent is running
- Multiple terminal tabs supported

#### Provider-Specific Connectivity

| Provider    | How to reach PTY server                                                                                                      |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------- |
| **E2B**     | E2B exposes ports via `sandbox.getHostname(port)` — PTY server listens on known port, API connects via E2B's port forwarding |
| **Docker**  | Map PTY server port in `docker-compose.yml` or use `docker exec` as an alternative (simpler but less clean)                  |
| **Daytona** | Daytona workspaces expose ports via their API — similar to E2B                                                               |

#### Alternative: Provider-Native Exec

Instead of running a custom PTY server, use each provider's built-in exec/terminal API:

| Provider    | Native API                                                                       |
| ----------- | -------------------------------------------------------------------------------- |
| **E2B**     | `sandbox.terminal.start()` — returns a Terminal object with stdin/stdout streams |
| **Docker**  | `docker exec -it <container> /bin/bash` via Docker Engine API                    |
| **Daytona** | Workspace exec endpoint                                                          |

**Trade-off**: Provider-native APIs are simpler to implement (no PTY server to install) but create provider-specific code paths in the API layer. The custom PTY server approach is provider-agnostic — every provider just needs to expose a port.

#### Recommended Approach

**Phase 1 — Provider-native exec** (faster to ship):

- Use E2B's `sandbox.terminal` API in production
- Use Docker exec API for local dev
- Proxy through the Fennec API WebSocket endpoint
- Frontend renders with xterm.js

**Phase 2 — Custom PTY server** (better long-term):

- Bundle a PTY server alongside the daemon for provider-agnostic terminal access
- Standardize the connection model across all providers
- Add features: shared terminals (multiple users watching), read-only observer mode, terminal recording/replay

### Data Flow

```
User types "ls -la" in web terminal
  → xterm.js sends keystroke via WebSocket
  → API WS proxy forwards to sandbox PTY
  → PTY server writes to bash PTY stdin
  → bash executes, writes output to PTY stdout
  → PTY server sends output via WebSocket
  → API WS proxy forwards to frontend
  → xterm.js renders output
```

Latency budget: the full round-trip should be <100ms for the terminal to feel responsive. WebSocket keeps the connection persistent — no HTTP overhead per keystroke.

### Security Considerations

- Terminal access requires the same auth as the thread/sandbox (session cookie + workspace membership)
- The PTY shell runs as the same user as the agent — same permissions, same filesystem access
- Rate-limit WebSocket connections to prevent abuse
- Terminal sessions should auto-close when the sandbox hibernates or is destroyed
- Consider read-only mode for observers (team members watching but not typing)

### UI Integration

The terminal should be accessible from:

1. **Thread view** — a "Terminal" tab alongside the chat/activity stream, visible while the agent is running
2. **Task detail** — quick terminal access scoped to the task's sandbox
3. **Standalone** — `/terminal/:sandboxId` for direct access

Terminal panel should support:

- Split view: agent chat on top, terminal on bottom (or side-by-side)
- Resize handle between chat and terminal
- Multiple terminal tabs (like VS Code's integrated terminal)
- Visual indicator showing sandbox status (running/paused/hibernated)

### Schema Changes

No new tables required. The sandbox connection info (provider, sandboxId, port) is already tracked in the `thread` table's `sandbox_id` and `sandbox_provider` columns. The PTY server port can be a known constant (e.g., `9100`).

### Dependencies

- **xterm.js** + **@xterm/addon-fit** + **@xterm/addon-web-links** — frontend terminal emulation
- **node-pty** — PTY allocation in the sandbox (only if custom PTY server approach)
- Existing WebSocket infrastructure in `packages/realtime/` can be extended for terminal proxying

---

## Other Deferred Items

The following items are referenced as planned/future across the system design docs but are not yet implemented:

### Daytona Sandbox Provider

Referenced in the sandbox contract docs. A third sandbox provider alongside Docker (local) and E2B (production). Implementation deferred until Daytona API stabilizes.

### Agent Protocol Adapters (OpenAI, Custom)

The agent pipeline defines an adapter interface. Currently only the Claude adapter is implemented. Planned adapters:

| Adapter         | File                        | Status  | Notes                               |
| --------------- | --------------------------- | ------- | ----------------------------------- |
| `OpenAIAdapter` | `adapters/openai-agents.ts` | Planned | OpenAI Agents SDK, streaming events |
| `CustomAdapter` | `adapters/custom.ts`        | Planned | HTTP webhook to custom runner       |

### Full Auth Migration (JWT)

The auth flow docs describe a phased migration from session cookies to JWT for inter-service auth. Phase A (current session-based auth) is implemented. Phases B and C (full JWT migration for service-to-service and daemon auth) are planned.

### Database Schema: Future Tables

The following schema additions are planned but not yet built:

- **Execution contexts table** — Decouples sandbox lifecycle from threads (E38)
- **Conversation-to-execution-context junction** — Enables one sandbox to serve multiple conversations
- **Extended conversation model** — New columns for conversation-level settings and agent config

See `docs/system-design/database-schema.md` for full schema details.

### Load Testing

Performance baselines (documented in the Operational Architecture section) are estimates based on architecture analysis. Validation via k6 or Artillery load tests is planned but not yet executed.

### Worker Expansion

The Worker process is designed to absorb additional background jobs beyond context compilation and cost calculation:

- Webhook delivery service (outbound HTTP with retries)
- Notification dispatch (email, Slack, Telegram digests)
- Analytics aggregation

These will be added as usage patterns emerge during dogfooding.

---

## References

- [ADR-001: Defer Flow Editor](../adr/ADR-001-defer-flow-editor.md)
- [E43 — Flow Editor Strategic Deferral](../project-management/phase-12-re-architecture/epics/epic-43-flow-editor-deferral/README.md)
- [E43-S03 — Preserve API Stubs](../project-management/phase-12-re-architecture/epics/epic-43-flow-editor-deferral/stories/story-e43-s03-preserve-api-stubs/README.md)
