# Fennec v2 PRD Analysis — Terragon Gap Analysis

## Overview

This document compares the Fennec v2 PRD with Terragon's actual open-source implementation to identify what can be inherited, what is genuinely new, where architecture differs, and what decisions need to be made before building.

**Terragon** (as of its January 2026 shutdown snapshot) is an AI-native task execution platform — "delegate work to coding agents in the cloud." It provides thread-based chat with AI agents, sandbox-isolated execution, GitHub integration, multi-agent support, and automations.

**Fennec v2** aspires to be a full "AI-native development operating system" — extending the task execution concept into a complete software delivery lifecycle covering requirements capture, project management, sprint planning, cost intelligence, and visual automation.

---

## 1. What Fennec v2 Inherits from Terragon (Can Be Lifted/Adapted)

### 1.1 Thread/Chat System ✅ Direct Lift

Terragon has a mature thread system:

- **DB Schema**: `thread` table with status lifecycle (`draft` → `queued` → `booting` → `working` → `checkpointing` → `complete`), messages stored as JSONB, error handling, scheduling
- **Thread Chats**: `thread_chat` table for multi-turn conversations within a thread (v1 threads)
- **Thread Visibility**: `thread_visibility` table (`private`, `link`, `repo`)
- **Read Status**: `thread_read_status` and `thread_chat_read_status` tables for unread indicators
- **Thread Sources**: Rich source tracking (`www`, `cli`, `slack-mention`, `github-mention`, `automation`)
- **Parent/Child**: `parentThreadId` and `parentToolId` for thread hierarchies
- **Draft Messages**: `draftMessage` field for unsent message persistence

**Fennec adaptation**: Terragon threads are task-focused (one thread ≈ one task/agent session). Fennec threads are conversation-focused (one thread can spawn many tasks). The DB model needs restructuring — Fennec threads should NOT embed agent/sandbox state directly. Instead, threads link to tasks, and tasks own agent/sandbox state.

### 1.2 Task Execution & Agent Orchestration ✅ Core Engine

Terragon's daemon (`packages/daemon`) is the execution engine:

- **TerragonDaemon class**: Manages active agent processes, message buffering, retry with backoff
- **Multi-agent support**: Claude Code, OpenAI Codex, Amp, Gemini, OpenCode — each with dedicated command builders
- **Agent lifecycle**: Process spawning, idle watchdog, graceful stopping, message polling
- **Session management**: Claude session checkpoints stored in R2
- **Runtime abstraction**: `IDaemonRuntime` interface for sandbox vs local execution
- **Agent frontmatter**: Configuration parsing for agent-specific settings

**Fennec adaptation**: The daemon is directly reusable. Fennec needs to add:

- Brain Agent coordination layer on top (PRD §8.4)
- Task queue management (the daemon runs individual tasks; Fennec needs orchestration across tasks)
- Per-task cost tracking integration

### 1.3 Sandbox Management ✅ Direct Lift

- **Providers**: E2B and Daytona sandbox providers (`packages/sandbox`)
- **Sandbox images**: Template system (`packages/sandbox-image`) with customizable images
- **Status tracking**: `provisioning` → `booting` → `running` → `paused` → `killed`
- **Terminal streaming**: PTY connection via broadcast for real-time terminal output
- **Per-thread sandboxes**: Each thread gets its own isolated sandbox with git repo clone

**Fennec adaptation**: Map sandbox lifecycle to tasks instead of threads. Consider adding Docker as a local-only sandbox option (PRD §8.2 mentions Docker).

### 1.4 Real-Time Streaming ✅ Architecture Lift (with changes)

Terragon uses **PartyKit** for real-time:

- **Broadcast server** (`apps/broadcast`): Stateless PartyKit room that relays messages
- **Channel types**: User channels (per-user updates) and Sandbox channels (terminal streaming)
- **Message types**: Thread updates (status, messages, unread), user settings changes, credential updates
- **Terminal PTY**: Bidirectional terminal I/O through sandbox broadcast channels

**Fennec adaptation**: The PRD suggests Redis pub/sub. PartyKit is actually simpler for the current use case. Decision needed (see §4).

### 1.5 GitHub Integration ✅ Direct Lift

- **GitHub App**: Full OAuth app with webhook handling (`packages/shared/src/github-app.ts`)
- **PR management**: `github_pr` table tracking PR status, mergeable state, check status
- **Check runs**: `github_check_run` table for CI status tracking
- **Auto PR creation**: Configurable auto-create draft PRs on thread completion
- **Branch management**: Configurable branch name prefix, auto-push
- **GitHub mentions**: Create threads from @mentions on issues/PRs
- **Webhooks**: PR events, issue events, check run events

### 1.6 Cost Tracking Basics ✅ Partial Lift

Terragon has foundational cost tracking:

- **Usage events**: `usage_events` table tracking costs per user with token-level granularity (input, cached input, cache creation, output tokens)
- **SKU tracking**: Per-model cost tracking (Sonnet, Haiku, Opus, GPT-5, Gemini, etc.)
- **Aggregation cache**: `usage_events_agg_cache_sku` for efficient running totals
- **Credits system**: `user_credits` table for prepaid credits with grant types (signup bonus, Stripe top-up, auto-reload)
- **Billing integration**: Full Stripe subscription management

**What's missing for Fennec**: Per-workspace cost isolation, per-task cost attribution, budget alerts, auto-downgrade, cost dashboards with time-series charts. Terragon tracks costs at user level only.

### 1.7 CLI Tool ✅ Direct Lift

- **`terry` CLI** (`apps/cli`): Commands for local task management, MCP server for Cursor/Claude Code integration
- **CLI API contract**: Shared types between CLI and server (`packages/cli-api-contract`)

### 1.8 Automations ✅ Partial Lift

Terragon has basic automations:

- **DB schema**: `automations` table with trigger types, configs, actions, cron scheduling
- **Trigger types**: Cron schedules, PR events, issue events
- **Actions**: Create threads with predefined messages/repos
- **Cron system**: `packages/shared/src/automations/cron.ts` for scheduled execution
- **UI**: Automations list and detail pages

**What's missing for Fennec**: Visual flow builder (no node-based editor), complex multi-step pipelines, condition nodes, AI-configurable flows. Terragon automations are trigger → single action, not multi-step flows.

### 1.9 Environment Configuration ✅ Direct Lift

- **Per-repo environments**: `environment` table with encrypted env vars, MCP config, setup scripts
- **Global environments**: `isGlobal` flag for cross-repo settings
- **Agent credentials**: `agent_provider_credentials` table for per-agent API keys/OAuth tokens

### 1.10 Settings & Admin ✅ Direct Lift

- **User settings**: `user_settings` table (PR behavior, sandbox defaults, custom system prompt, model preferences)
- **Feature flags**: Full feature flag system with user overrides
- **Admin panel**: Internal admin tools (user management, sandbox debugging, feature flags, abuse detection)
- **Slack integration**: Full Slack app with installations, accounts, settings, @mention handling

---

## 2. What Fennec v2 Adds NEW (Not in Terragon)

### 2.1 Workspace Concept 🆕 Major New Feature

Terragon has **no workspace concept**. Everything is user-scoped:

- Threads belong to users, not workspaces
- Repos are selected per-thread, not grouped
- No context isolation between projects/clients
- No per-workspace settings, colors, or cost tracking

**Fennec workspace requirements**:

- Isolated context per client/product
- Per-workspace projects, threads, tasks, sprints, costs, settings
- Workspace accent colors for visual differentiation
- ⌘+1/2/3 switching with full state preservation
- URL prefix: `/w/:workspaceId/...`

**Implementation impact**: This is the most fundamental architectural addition. Every query needs workspace scoping. The entire data model wraps around workspace IDs.

### 2.2 Task as a First-Class Entity 🆕 Major Remodel

In Terragon, **a thread IS a task**. There's no separate task entity:

- Thread = conversation + agent execution + sandbox + git state
- No separate task board/kanban (the thread list IS the task list)
- No task decomposition — one thread = one unit of work

**Fennec separates these concerns**:

- Thread = conversation (the spec, the brainstorm, the meeting notes)
- Task = atomic unit of work (spawned FROM threads, executed BY agents)
- One thread can spawn many tasks
- Tasks have their own lifecycle, priorities, dependencies, cost tracking
- Tasks can exist without threads (created directly)

**Implementation impact**: Need a new `task` table with: status, priority, acceptance criteria, dependencies, sprint assignment, cost, agent assignment, diffs, etc. The thread→task pipeline is the core innovation.

### 2.3 Sprint System with Intelligence 🆕

Terragon has **no sprint/cycle concept**.

**Fennec sprint features**:

- Micro-sprints (hours) to weekly sprints to custom durations
- Auto-planning: AI suggests task inclusion based on priority/dependencies/capacity
- Velocity tracking: tasks/cost/value per sprint with trends
- Burndown charts: real-time progress visualization
- Sprint retrospectives: AI-generated summaries
- Rollover: uncompleted tasks auto-move to next sprint with priority boost

### 2.4 Meeting Notes → Task Extraction Pipeline 🆕

Terragon has no concept of pasting meeting notes or transcripts and extracting actionable items.

**Fennec pipeline**:

- Paste raw meeting notes/transcript into a thread
- AI identifies: decisions made, requirements, open questions, scope boundaries
- Generates TaskProposal cards inline in the thread
- Interactive approval: edit, approve, dismiss individual tasks
- Decision log tracking

### 2.5 AI-Powered Task Decomposition (`/plan` Flow) 🆕

While Terragon threads accept user messages and agents execute, there's no structured task decomposition:

- No TaskProposal cards
- No acceptance criteria generation
- No cost estimation before execution
- No dependency analysis
- No one-click approval flow

### 2.6 Multiple Task View Modes 🆕

Terragon has a simple thread list (sidebar) and thread detail view. No alternative views.

**Fennec adds**:

- **Kanban**: Drag-and-drop columns by status
- **Timeline**: Gantt-style with dependencies
- **Table**: Dense sortable list (Linear-style)
- **Graph**: Visual dependency graph
- **Focus**: Single-task deep dive
- **Dynamic grouping**: By status, priority, project, agent, sprint, tag

### 2.7 Flow Builder (Visual Automation) 🆕

Terragon automations are simple trigger→action pairs configured via forms.

**Fennec Flows**:

- Visual node-based editor (ReactFlow)
- Multi-step pipelines with conditions
- AI-configurable ("Create a flow that...")
- Context-aware (can read task/sprint/cost data)
- Dry-run testing
- Version control

### 2.8 Command Bar (⌘K) 🆕

Terragon has no command palette.

**Fennec command bar**:

- Navigate to any entity
- Create tasks/threads inline
- Execute commands
- Full-text search
- AI chat mode
- Fuzzy matching with recent history

### 2.9 Budget Controls with Auto-Downgrade 🆕

Terragon has usage tracking and Stripe billing but no budget controls.

**Fennec adds**:

- Daily/weekly/monthly limits per workspace
- Hard stop vs soft warning
- Auto-downgrade model when budget is tight (Claude → Haiku)
- Cost estimation before task execution

### 2.10 Decision Log Tracking 🆕

Terragon doesn't track decisions made in conversations.

**Fennec tracks**:

- Decisions made ("We agreed to use Stripe")
- Scope boundaries ("Not doing mobile for v1")
- Open questions that block tasks
- All logged per-thread, referenced in future tasks

### 2.11 Brain Agent Coordination Layer 🆕

Terragon runs agents independently — one agent per thread, no coordination.

**Fennec Brain Agent**:

- High-capability model (Opus/GPT-4) that decomposes missions into tasks
- Plans execution order across multiple worker agents
- Reviews agent output
- Handles escalations
- Resolves conflicts between parallel agents

### 2.12 Cockpit Dashboard 🆕

Terragon has a basic dashboard page, but it's essentially the thread list.

**Fennec Cockpit**:

- Live task stream with real-time agent output
- Sprint velocity and goal tracking
- Cost burn rate visualization
- Quick actions (approve diff, retry task, jump to terminal)
- Activity timeline

---

## 3. Architecture Differences

### 3.1 Backend Language

| Aspect     | Terragon                                      | Fennec PRD | Recommendation                                                                                                                                          |
| ---------- | --------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| API Server | Node.js (Next.js API routes + server actions) | Rust or Go | **Start with Node.js/Next.js** — matches terragon's proven patterns, faster development. Migrate performance-critical paths to Rust/Go later if needed. |

**Why Node.js first**: Terragon's entire backend runs via Next.js server actions and API routes. Rewriting in Rust/Go means rebuilding everything from scratch — auth, DB queries, GitHub webhooks, Stripe integration, etc. The PRD's Rust/Go suggestion is aspirational; pragmatically, start with what works.

### 3.2 Real-Time Architecture

| Aspect  | Terragon                             | Fennec PRD    | Recommendation                                                                                                                       |
| ------- | ------------------------------------ | ------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Pub/Sub | PartyKit (stateless broadcast rooms) | Redis pub/sub | **Keep PartyKit for v1** — it's simpler, already proven, and handles the broadcast use case well. Redis adds operational complexity. |

PartyKit advantages: Deploys to Cloudflare edge, zero infrastructure management, built-in WebSocket handling, room-based isolation.

Redis advantages: More flexible pub/sub patterns, can serve as cache too, better for complex event routing.

**Recommendation**: PartyKit for client-facing WebSocket. Add Redis only if needed for server-side event bus (e.g., daemon-to-API communication).

### 3.3 State Management

| Aspect       | Terragon | Fennec PRD         | Recommendation                                                       |
| ------------ | -------- | ------------------ | -------------------------------------------------------------------- |
| Client State | Jotai    | "Zustand or Jotai" | **Keep Jotai** — already proven in terragon, atomic model fits well. |

### 3.4 URL Structure

| Terragon            | Fennec PRD                          |
| ------------------- | ----------------------------------- |
| `/task/[id]`        | `/w/:workspaceId/tasks/:id`         |
| `/dashboard`        | `/w/:workspaceId`                   |
| `/automations`      | `/w/:workspaceId/flows`             |
| `/environments`     | `/w/:workspaceId/settings` (merged) |
| `/settings`         | `/settings` (global)                |
| No thread list page | `/w/:workspaceId/chat`              |

Key difference: Every route in Fennec is workspace-scoped with `/w/:workspaceId` prefix.

### 3.5 Data Model

| Terragon                 | Fennec                    |
| ------------------------ | ------------------------- |
| Thread = task (combined) | Thread ≠ Task (separated) |
| User-scoped data         | Workspace-scoped data     |
| No sprints               | Sprint entity             |
| No task dependencies     | Task dependency graph     |
| No task priorities       | Task priority system      |
| Simple thread list       | Multiple view modes       |

### 3.6 Authentication

| Terragon                   | Fennec                         |
| -------------------------- | ------------------------------ |
| GitHub OAuth (better-auth) | TBD — likely same              |
| Single-user focused        | Multi-user workspace (Phase 4) |

### 3.7 Database

Both use PostgreSQL with Drizzle ORM. Terragon also uses SQLite mention in PRD but doesn't actually use it (all data is in Postgres).

### 3.8 Deployment

| Terragon                | Fennec               |
| ----------------------- | -------------------- |
| Vercel (Next.js)        | TBD                  |
| PartyKit on Cloudflare  | TBD                  |
| E2B / Daytona sandboxes | Same + Docker option |

---

## 4. Key Risks and Decisions Needed

### 4.1 Critical Decisions Before Building

#### Decision 1: Thread/Task Separation Architecture

**Question**: How exactly do threads spawn tasks? What's the data flow?

- Option A: Thread messages contain inline TaskProposal cards (UI components rendered in chat). Approved proposals create task records.
- Option B: AI generates a structured plan document, user approves, system creates tasks.
- **Recommendation**: Option A — keeps everything in the thread flow, matches PRD vision.

#### Decision 2: Backend Language

**Question**: Node.js (Next.js) or Rust/Go for API?

- **Recommendation**: Node.js with Next.js for v1. The terragon codebase gives us 80% of the backend for free. Rewriting in Rust/Go is a 3-6 month detour with no user-facing benefit for v1.

#### Decision 3: Real-Time Stack

**Question**: Keep PartyKit or switch to Redis pub/sub?

- **Recommendation**: Keep PartyKit for WebSocket broadcasting. Add Redis only if server-side event bus is needed.

#### Decision 4: Workspace Data Isolation

**Question**: How to scope data to workspaces?

- Option A: Add `workspaceId` foreign key to every table (thread, task, sprint, etc.)
- Option B: Separate database per workspace
- **Recommendation**: Option A — simpler, standard pattern. Row-level security if needed later.

#### Decision 5: Brain Agent Implementation

**Question**: How does the Brain Agent actually work?

- The PRD describes it at a high level but doesn't specify the implementation
- Is it a persistent process? A stateless function called per-mission?
- How does it communicate with worker agents?
- **Need**: Detailed technical spec for the Brain Agent before implementation

#### Decision 6: Task Execution Model

**Question**: Does Fennec run its own daemon or reuse terragon's?

- Terragon's daemon runs IN the sandbox (spawned by the sandbox)
- Fennec could run a daemon on the server that manages sandbox+agent lifecycle
- **Recommendation**: Reuse terragon's daemon architecture — it's proven and handles agent lifecycle well

### 4.2 Underspecified Areas in the PRD

1. **Brain Agent**: How does mission decomposition actually work? What model/prompt architecture? How are worker agents coordinated in real-time? How are conflicts resolved?

2. **Task Dependencies**: The PRD shows dependency badges but doesn't specify how dependencies are resolved at execution time. Does the system automatically run dependent tasks in order?

3. **Flow Builder Data Model**: What's the schema for flows? How are nodes/edges stored? How is execution state tracked? The PRD describes the UI but not the backend.

4. **Meeting Notes Processing**: What AI pipeline extracts decisions/requirements/questions? Is this a single LLM call or a multi-step chain? How are extracted items linked back to source text?

5. **Multi-User Workspaces**: Phase 4 mentions teams but the PRD's data model is single-user. How do workspace permissions work? Can multiple users see the same threads?

6. **Offline/Local Mode**: The PRD asks about offline-first with SQLite but doesn't decide. Current terragon is fully server-side.

7. **Cost Estimation**: "This mission will cost approximately $2.40-$3.80" — how is this estimated before execution? Based on what model?

8. **Task Acceptance Criteria Verification**: How does the system know when acceptance criteria are met? Manual review only, or automated testing?

9. **Sprint Auto-Planning**: What algorithm/heuristic does the AI use to suggest tasks for a sprint? Based on priority alone, or also considering estimated effort, dependencies, and team capacity?

10. **Decision Log Schema**: How are decisions stored? Separate table? Embedded in thread messages? How are they referenced from tasks?

### 4.3 Implementation Risk Assessment

| Risk                                                                                                              | Severity | Mitigation                                                                                                 |
| ----------------------------------------------------------------------------------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------- |
| Thread→Task separation is a major architectural change from terragon                                              | High     | Design the task schema carefully before coding. Get the data model right first.                            |
| Workspace scoping touches every query                                                                             | Medium   | Add workspace middleware early. Every API route and query gets workspace context.                          |
| Brain Agent is novel and unproven                                                                                 | High     | Build Phase 1 without Brain Agent. Manual task creation first, AI decomposition second.                    |
| Flow Builder is a complex UI undertaking                                                                          | Medium   | Defer to Phase 3 as PRD suggests. Use ReactFlow library.                                                   |
| Cost tracking per workspace/task requires event attribution                                                       | Medium   | Add workspaceId and taskId to usage_events from day one.                                                   |
| Sprint intelligence (auto-planning, velocity, retrospectives) requires substantial AI prompting and data analysis | Medium   | Start with basic sprints (manual task assignment, simple progress tracking). Add intelligence iteratively. |

---

## 5. Recommended Build Order

Based on this analysis, the recommended build order (aligned with PRD phases):

### Foundation Sprint (Weeks 1-2)

1. Workspace data model and API
2. Task entity (separate from thread) with basic CRUD
3. Thread system (adapted from terragon, workspace-scoped)
4. Basic kanban view (status columns)

### Core Loop Sprint (Weeks 3-4)

5. Agent execution integration (adapt terragon daemon)
6. Real-time streaming (adapt PartyKit broadcast)
7. Task detail with diff preview
8. Thread → Task proposal flow (AI decomposition)

### Intelligence Sprint (Weeks 5-8)

9. Sprint system (basic → intelligent)
10. Cost tracking per workspace/task
11. Command bar (⌘K)
12. Meeting notes → task extraction
13. Multiple view modes
14. Budget controls

### Automation Sprint (Weeks 9-12)

15. Flow builder
16. GitHub integration (adapt terragon's)
17. Activity feed
18. Dashboard/Cockpit

---

## 6. Summary Table

| Feature                    | In Terragon? | Effort to Adapt | Notes                                  |
| -------------------------- | ------------ | --------------- | -------------------------------------- |
| Thread/Chat                | ✅ Yes       | Medium          | Need to decouple from task/agent state |
| Agent Execution (Daemon)   | ✅ Yes       | Low             | Direct lift with minor modifications   |
| Sandbox Management         | ✅ Yes       | Low             | Map to tasks instead of threads        |
| Real-Time (PartyKit)       | ✅ Yes       | Low             | Add workspace/task channel types       |
| GitHub Integration         | ✅ Yes       | Low             | Direct lift                            |
| Cost Tracking (basic)      | ✅ Yes       | Medium          | Add workspace/task scoping             |
| CLI Tool                   | ✅ Yes       | Low             | Adapt API contract                     |
| Automations (basic)        | ✅ Yes       | Medium          | Extend to multi-step flows             |
| Environments               | ✅ Yes       | Low             | Add workspace scoping                  |
| Auth & Settings            | ✅ Yes       | Low             | Direct lift                            |
| **Workspaces**             | ❌ No        | **High**        | New data model, affects everything     |
| **Task Entity**            | ❌ No        | **High**        | Core new entity with full lifecycle    |
| **Sprint System**          | ❌ No        | **Medium**      | New entity + AI intelligence           |
| **Meeting Notes Pipeline** | ❌ No        | **Medium**      | AI pipeline, new UX                    |
| **Task Decomposition**     | ❌ No        | **Medium**      | AI + interactive proposal cards        |
| **Multiple View Modes**    | ❌ No        | **Medium**      | Kanban, timeline, table, graph, focus  |
| **Flow Builder**           | ❌ No        | **High**        | Visual node editor (ReactFlow)         |
| **Command Bar**            | ❌ No        | **Medium**      | cmdk-style palette                     |
| **Budget Controls**        | ❌ No        | **Low-Medium**  | Extend cost tracking                   |
| **Decision Log**           | ❌ No        | **Low**         | New schema + AI extraction             |
| **Brain Agent**            | ❌ No        | **High**        | Novel orchestration layer              |
| **Cockpit Dashboard**      | ❌ No        | **Medium**      | New dashboard with live streams        |
