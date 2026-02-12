# Fennec v2 — Product Requirements Document

## The Next-Generation AI-Native Development Operating System

**Version:** 2.0
**Last Updated:** February 2026
**Status:** Draft

---

## 1. Vision

**Fennec is not a tool. It is the operating system for how software gets built.**

Today's developer tools are fragmented: project management lives in Jira, code lives in VS Code, deployments live in Vercel, monitoring lives in Datadog, and AI assistance lives in ChatGPT. Developers spend 40% of their time context-switching between these tools, losing flow state, and translating intent between systems that don't talk to each other.

Fennec eliminates this fragmentation. It is a unified surface where a developer _thinks_ about what they want to build, and the system _orchestrates_ everything needed to make it happen — from task decomposition, to code generation, to deployment, to monitoring, to cost optimization — all within a single, cohesive experience.

**The core insight:** The best developer is one who thinks like a product manager. Fennec makes that not just possible, but inevitable. You describe _outcomes_. Fennec handles _execution_.

Fennec serves two fundamental modes of operation:

- **Service mode**: A client describes what they need in a meeting. That conversation becomes requirements, requirements become tasks, tasks become shipped software — all in one flow, within one workspace.
- **Product mode**: An internal team ideates on a feature. The brainstorm becomes a spec, the spec becomes a sprint, the sprint runs autonomously — all without leaving the conversation that started it.

In both cases, the distance between "someone said something" and "code is in production" collapses to near-zero.

---

## 2. Mission

To collapse the entire software delivery lifecycle — from a conversation about what to build, through requirements gathering, task execution, and deployment — into a single, continuous flow. Fennec is an AI-native platform where long-running autonomous agents handle execution while humans focus on thinking, deciding, and reviewing.

---

## 3. Target Users & Personas

### 3.1 The Product Builder (Product Company Mode)

- Technical founder, engineering lead, or full-stack developer
- Building their own SaaS product, internal tool, or open-source project
- Wears both the PM and developer hat — thinks in features, ships in code
- Wants to ideate, spec, and execute within one tool instead of bouncing between Notion, Linear, Slack, and an IDE
- Needs visibility into cost, velocity, and quality across the product

### 3.2 The Service Delivery Lead (Service Company Mode)

- Agency owner, tech lead at a consultancy, or freelancer managing client work
- Juggles multiple client projects with different requirements and timelines
- Needs workspace isolation between clients (billing, context, access)
- Captures requirements from client meetings/calls and turns them into executable work
- Values transparent cost tracking for client billing and profitability analysis

### 3.3 The Solo Shipper

- Solo developer or very small team (1-3 people)
- Wants to ship 10x faster without hiring
- Comfortable with AI but frustrated that current tools are fragmented
- Needs the simplest possible path from idea to production

---

## 4. Core Concepts & Terminology

### The Fennec Model

Fennec has a deliberately flat structure. No unnecessary nesting. Three levels is all you need:

```
Workspace                    ← One per client, product, or context
  ├── Projects               ← Git repositories linked to this workspace
  ├── Threads                ← Conversations (the entry point for EVERYTHING)
  ├── Tasks                  ← Units of work (spawned from threads or created directly)
  └── Sprints                ← Optional time-boxed grouping of tasks
```

**Why this is flat:** Deep hierarchies (Org → Team → Project → Epic → Story → Subtask → ...) are why people hate Jira. In Fennec, a Thread can directly spawn Tasks. A Task can directly run. There's no mandatory middle layer. Sprints are optional grouping — useful when you want them, invisible when you don't.

### Key Concepts

| Concept       | Definition                                                                                                                                                                                                                                                                                       |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Workspace** | An isolated context. For a product company: one workspace per product. For a service company: one workspace per client. Everything inside is scoped — projects, threads, tasks, costs, settings.                                                                                                 |
| **Thread**    | **The universal entry point.** A conversation that can be anything: a client meeting debrief, a brainstorm, a bug report, a feature spec, a code review. Threads are where ideas enter the system. The AI watches the conversation and surfaces actionable work — you approve, it becomes tasks. |
| **Task**      | An atomic unit of work. Has acceptance criteria, priority, and an execution target (which AI agent runs it). Tasks can be AI-executable or human-required. Tasks track their own cost, diffs, and status.                                                                                        |
| **Project**   | A git repository linked to the workspace. Tasks execute against projects. A workspace can have multiple projects (e.g., frontend + backend + infra).                                                                                                                                             |
| **Sprint**    | An optional time-boxed grouping. Useful for organizing a week's work or a client deliverable. Not mandatory — tasks can exist outside sprints.                                                                                                                                                   |
| **Agent**     | An AI executor (Claude Code, Codex, or custom). Configured per-workspace or per-task.                                                                                                                                                                                                            |
| **Flow**      | A reusable automation. "When a task completes, run tests and notify Slack." Flows connect events to actions.                                                                                                                                                                                     |

### The Thread → Task Pipeline (Core Innovation)

The most important concept in Fennec is that **Threads are the source of truth for requirements.** Here's how it works in practice:

**Service company scenario:**

> You just finished a client call. You paste your meeting notes (or voice memo transcript) into a Thread. Fennec's AI reads the notes, identifies actionable items, and proposes Tasks with acceptance criteria. You review, tweak, approve — and agents start executing. The client's words become running code within minutes, not days.

**Product company scenario:**

> Your team is brainstorming a new feature in a Thread. As the conversation evolves, the AI identifies decisions being made and requirements crystallizing. It proposes a structured task breakdown. You approve what makes sense, edit what doesn't, and defer the rest. No separate "write a spec" step — the conversation IS the spec.

**Solo developer scenario:**

> You type "I need user auth with Google OAuth and magic links" into a Thread. The AI proposes 4 tasks with acceptance criteria and cost estimates. You hit approve. Tasks execute. You review diffs. Done.

In all cases: **conversation → structured work → execution → review**. One flow.

---

## 5. Feature Breakdown

### 5.1 The Cockpit (Dashboard)

**What it is:** The first thing you see. A single-screen overview of everything that matters right now.

**Design Philosophy:** Inspired by aviation cockpits — every piece of information is there because it saves lives (or in our case, saves time). No decorative elements. Every pixel earns its place.

**Layout:**

```
┌─────────────────────────────────────────────────────────────┐
│ ⌘K Command Bar                                    [ws] [⚙] │
├────────┬────────────────────────────────────────────────────┤
│        │                                                    │
│ SIDE-  │  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐  │
│ BAR    │  │ Active Runs  │ │ Sprint Goal │ │ Cost Burn   │  │
│        │  │ ● 3 running  │ │ 67% done    │ │ $4.20 today │  │
│ work-  │  │ ○ 2 queued   │ │ 4 remaining │ │ $12.80 wk   │  │
│ space  │  └─────────────┘ └─────────────┘ └─────────────┘  │
│ nav    │                                                    │
│        │  ┌──────────────────────────────────────────────┐  │
│ ------│  │         LIVE TASK STREAM                     │  │
│        │  │                                              │  │
│ proj   │  │  ▶ auth-service: Implementing OAuth flow     │  │
│ list   │  │    ├─ Writing tests... (14s)                 │  │
│        │  │    ├─ 42 lines changed in 3 files            │  │
│ sprint │  │    └─ Est. 2 min remaining                   │  │
│ list   │  │                                              │  │
│        │  │  ✓ api-gateway: Rate limiting complete       │  │
│ threads│  │    └─ 3 files, 127 lines, $0.08              │  │
│        │  │                                              │  │
│ flows  │  │  ✗ frontend: Login form — test failure       │  │
│        │  │    └─ [View Diff] [Retry] [Discuss]          │  │
│ ------│  │                                              │  │
│        │  └──────────────────────────────────────────────┘  │
│ recent │                                                    │
│ activ  │  ┌──────────────────────────────────────────────┐  │
│        │  │         ACTIVITY TIMELINE                    │  │
│        │  │  Just now  Task "OAuth flow" started          │  │
│        │  │  2m ago    Sprint "Auth Sprint" created       │  │
│        │  │  5m ago    3 tasks decomposed from mission    │  │
│        │  └──────────────────────────────────────────────┘  │
│        │                                                    │
└────────┴────────────────────────────────────────────────────┘
```

**Key Features:**

- **Live Task Stream**: Real-time view of what AI agents are doing RIGHT NOW. Not just status badges — actual streaming output, diffs being written, tests running. Like watching a teammate code in real-time.
- **Sprint Velocity**: Not just "how many tasks done" but "how much value delivered at what cost"
- **Cost Burn Rate**: Real-time token/cost tracking per workspace. Know exactly what your AI agents are costing.
- **Quick Actions**: From the dashboard, you can start a new mission, approve a diff, retry a failed task, or jump into any running task's terminal.

### 5.2 The Command Bar (⌘K)

**What it is:** The nerve center. A Raycast/Spotlight-style command palette that can do _everything_.

**Why it matters:** Power users hate clicking through menus. The command bar lets you perform any action in <3 keystrokes.

**Capabilities:**

- **Navigate**: Jump to any workspace, project, task, thread, or sprint
- **Create**: "New task: implement dark mode for settings page" → creates task with AI-generated description and criteria
- **Execute**: "Run auth-service tasks" → kicks off execution
- **Search**: Full-text search across all tasks, threads, code, and activity
- **Configure**: "Set default model to claude-opus" → updates workspace config
- **AI Chat**: Start typing naturally and it becomes a conversation. "What tasks are blocked right now?" → instant answer with links

**UX Details:**

- Opens with ⌘K (or Ctrl+K)
- Type-ahead with fuzzy matching
- Categories: Navigation | Actions | Search | AI
- Recent commands remembered
- Keyboard-navigable with arrow keys

### 5.3 Workspaces

**What it is:** Isolated environments for organizing related work. The top-level boundary for everything.

**Current State (v1):** Basic workspace selector with name and optional path.

**Next-Gen Vision:**

**How workspaces map to real-world use:**

| Mode                | Workspace =     | Example                                      |
| ------------------- | --------------- | -------------------------------------------- |
| **Service company** | One per client  | "Acme Corp", "Beta Inc", "Gamma LLC"         |
| **Product company** | One per product | "Main App", "Admin Dashboard", "Mobile API"  |
| **Solo developer**  | One per project | "My SaaS", "Side Project", "Open Source Lib" |

Everything is scoped to a workspace: threads, tasks, sprints, projects, costs, settings. When you switch workspaces, you switch full context — it's like opening a different desk with completely different work on it.

**Each workspace has:**

- **Its own projects** — linked git repositories
- **Its own threads** — conversations, client meetings, brainstorms
- **Its own tasks and sprints** — execution state
- **Its own cost tracking** — know exactly what this client/product costs
- **Its own AI model defaults** — use Claude here, Codex there
- **Its own accent color** — visual differentiation at a glance
- **Its own environment config** — API keys, secrets, agent settings

**Service company bonus:** Each workspace tracks cumulative cost. When billing a client, you know exactly how much AI execution cost went into their project. Filter by date range, export a summary — done.

**Switching:**

- ⌘+1/2/3 to switch between first three workspaces
- Workspace indicator always visible in sidebar
- Switching is instant — full state preserved per workspace (scroll position, open panels, active filters)

### 5.4 Task Decomposition (The `/plan` Flow)

**What it is:** The bridge between human intent and AI execution. Not a separate module — it's a capability within any Thread.

**How it works:** You describe what you want in a Thread (type it, paste notes, or use `/plan`). The AI analyzes your codebase, understands the existing patterns, and generates a **Task Proposal** — an interactive card right inside the thread.

**Three entry points, same result:**

1. **Direct**: Type "I need a REST API with auth and RBAC" → AI proposes tasks
2. **From meeting notes**: Paste notes → AI extracts requirements → proposes tasks for each
3. **From ideation**: Have a back-and-forth conversation about what to build → when you're ready, say "let's plan this" → AI synthesizes the conversation into tasks

**The Proposal Card:**

When the AI has enough context, it generates a **TaskProposal** inline in the thread:

1. **Summary** of what will be built
2. **Task list** with acceptance criteria, editable in-place
3. **Complexity & cost estimates** per task (small/medium/large)
4. **Dependencies** shown visually — which tasks need to complete before others start
5. **One-click approval** — approve all, or cherry-pick individual tasks
6. **Sprint assignment** — optionally group into a sprint, or just let them run standalone

**What makes this 10x:**

- No separate spec document. The thread IS the spec. The proposal IS the backlog.
- The AI remembers the full conversation context — "when the client said CSV export, they meant this" — and encodes it into acceptance criteria.
- Edit a task's criteria, and the cost estimate updates in real-time.
- Approve and tasks start executing immediately. No ceremony.

### 5.5 The Kanban Board (Tasks)

**What it is:** Visual task management with AI-native superpowers.

**Current State:** Basic kanban with pending/running/done/failed columns.

**Next-Gen Vision:**

**Multiple View Modes:**

- **Kanban** (default): Columns by status with drag-and-drop
- **Timeline**: Gantt-style view showing dependencies and execution order
- **Table**: Dense list view with sortable columns (like Linear)
- **Graph**: Visual dependency graph — see which tasks block others
- **Focus**: Single-task deep dive with terminal output, diffs, and conversation

**Smart Columns:**
Instead of static status columns, offer **dynamic grouping**:

- Group by: Status | Priority | Project | Agent | Sprint | Tag
- Filter by: Any combination of the above
- Save custom views per workspace

**Task Card Enhancements:**

```
┌─────────────────────────────────────┐
│ 🔴 HIGH  |  auth-service            │
│                                     │
│ Implement OAuth2 flow with Google   │
│                                     │
│ ■■■■■□□□  62% — writing tests       │
│                                     │
│ Deps: [user-model] [token-service]  │
│ Cost: $0.12  |  Agent: Claude Code  │
│                                     │
│ [View Diff] [Terminal] [Retry] [··]│
└─────────────────────────────────────┘
```

- **Live Progress Bar** on running tasks (not fake — based on acceptance criteria completion)
- **Inline Diff Preview** — see what changed without opening a new page
- **One-Click Actions** — Retry, Cancel, Reassign, Escalate to Human
- **Dependency Badges** — visual indicator of what this task depends on and what depends on it
- **Cost Per Task** — know exactly what each task cost in API tokens

### 5.6 The Terminal (Live Agent View)

**What it is:** Real-time view into what an AI agent is doing.

**Why it matters:** The #1 anxiety with AI agents is "what is it doing?" The Terminal eliminates this by giving full transparency.

**Features:**

- **Streaming Output**: See the agent's thought process, commands, and code changes in real-time
- **Diff View**: Side-by-side diff of files being modified
- **Intervention**: Pause the agent, send it a message ("try a different approach"), or cancel
- **History**: Scroll back through the full execution log
- **Multi-Agent Split**: View 2-4 agents side by side (like tmux)

**UX Pattern:**

- Accessible from any running task card (click "Terminal")
- Also available as a persistent panel (dock to bottom/right)
- Full-screen mode for deep focus
- Keyboard shortcut: ⌘+T to toggle terminal panel

### 5.7 Threads (The Heart of Fennec)

**What it is:** Threads are the universal entry point for all work. Not just "chat" — they're where ideas become software.

**Why threads are the centerpiece:**
Every piece of work starts as a conversation — whether it's a client call, a team brainstorm, a bug report, or a solo developer thinking out loud. Fennec treats these conversations as first-class data. The AI watches, extracts, and structures actionable work from natural conversation.

**Current State:** Basic chat with task proposal generation.

**Next-Gen Vision:**

**Context-Aware AI:**
The AI has full context of:

- Your workspace's projects, tasks, and sprints
- Running agent statuses and recent activity
- Your codebase structure and patterns
- Cost history and budget constraints
- Previous threads in this workspace

**Thread Input Modes:**

Threads accept more than just typed text:

- **Text** — normal conversation
- **Paste meeting notes** — paste raw notes from a client call or team meeting. AI identifies action items, decisions, requirements, and open questions. Proposes tasks for the actionable items.
- **Voice memo / transcript** — paste a transcript (from Otter, Fireflies, etc.) and the AI extracts requirements the same way.
- **File attachments** — drag in a design mockup, a spec doc, or a screenshot. AI analyzes and references it in task creation.
- **@ mentions** — reference specific projects, tasks, or past threads for context

**What the AI does with a conversation:**

As you talk (or paste notes), the AI identifies:

1. **Decisions made** — "We agreed to use Stripe for payments" → logged as a decision, referenced in future tasks
2. **Requirements** — "The client wants CSV export for reports" → proposed as a Task with acceptance criteria
3. **Open questions** — "Need to confirm: do they want real-time or batch export?" → surfaced as a question to resolve before the related task can run
4. **Scope boundaries** — "Not doing mobile for v1" → logged as a scope decision so agents don't over-build

The AI doesn't auto-create tasks. It **proposes** them as interactive cards within the thread. You review, edit, approve, or dismiss. You stay in control.

**Thread → Task Flow:**

```
Thread conversation happening...
      │
      ▼
AI identifies: "3 actionable items, 1 open question"
      │
      ▼
┌─────────────────────────────────────────────────┐
│ PROPOSED TASKS (inline in thread)                │
│                                                  │
│ ✅ 1. Implement Stripe checkout flow             │
│    Criteria: webhook handling, test mode...      │
│    Est: ~$0.15  |  [Edit] [Approve] [Dismiss]   │
│                                                  │
│ ✅ 2. Add CSV export to reports page             │
│    Criteria: all columns, UTF-8, download...     │
│    Est: ~$0.08  |  [Edit] [Approve] [Dismiss]   │
│                                                  │
│ ⚠️  3. Add email notifications for orders        │
│    BLOCKED: Which email provider? (open question)│
│    [Resolve Question] [Approve Anyway] [Dismiss] │
│                                                  │
│ [Approve All]  [Add to Sprint: "Week 12"]        │
└─────────────────────────────────────────────────┘
```

**Rich Embeds in Chat:**
Messages aren't just text. They can contain:

- **Task Proposal Cards** — interactive, editable task lists (as above)
- **Requirement Summaries** — AI-extracted requirements from meeting notes
- **Diff Previews** — inline code changes with approve/reject
- **Cost Reports** — spending summaries with charts
- **Sprint Summaries** — progress snapshots
- **Decision Log** — running list of decisions made in this thread

**Slash Commands in Chat:**

- `/plan` — "here's what I want to build" → task decomposition
- `/notes` — paste meeting notes → AI extracts requirements
- `/status` — get current sprint/task status
- `/cost` — get cost breakdown
- `/review` — start code review for latest changes
- `/retry <task-id>` — retry a failed task

### 5.8 Sprints

**What it is:** Time-boxed execution cycles.

**Current State:** Basic sprint creation with status tracking.

**Next-Gen Vision:**

**Flexible Time Boxes:**

- **Micro-Sprints** (1-4 hours): Quick feature bursts
- **Daily Sprints**: End-of-day review cycle
- **Weekly Sprints**: Traditional cadence for larger features
- **Custom Duration**: Set any start/end date

**Sprint Intelligence:**

- **Auto-Planning**: AI suggests which tasks to include based on priority, dependencies, and estimated capacity
- **Velocity Tracking**: How many tasks completed per sprint? How much did it cost? What's the trend?
- **Burndown Charts**: Real-time progress visualization
- **Sprint Retrospective**: AI-generated summary of what went well, what failed, and suggested improvements
- **Rollover**: Uncompleted tasks automatically roll to next sprint with priority boost

**Sprint View:**

```
┌────────────────────────────────────────────────────────────┐
│ Sprint: Auth System v1  |  Active  |  3 days remaining     │
├────────────────────────────────────────────────────────────┤
│                                                            │
│  Goal: "Complete user authentication with OAuth and JWT"   │
│                                                            │
│  Progress: ■■■■■■■□□□  7/10 tasks  |  $3.42 spent         │
│                                                            │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐   │
│  │ Pending  │  │ Running  │  │  Done    │  │ Failed   │   │
│  │          │  │          │  │          │  │          │   │
│  │ 1 task   │  │ 2 tasks  │  │ 6 tasks  │  │ 1 task   │   │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘   │
│                                                            │
│  Burndown:  ████████░░░░ (on track)                        │
│                                                            │
└────────────────────────────────────────────────────────────┘
```

### 5.9 Cost Intelligence

**What it is:** Deep visibility into how much your AI agents are costing you.

**Current State:** Basic total/worker/brain cost breakdown.

**Next-Gen Vision:**

**Cost Dashboard:**

- **Per-Workspace Spend**: Which workspace is most expensive?
- **Per-Project Spend**: Which project consumes the most tokens?
- **Per-Task Spend**: Which task was the most expensive? Why?
- **Per-Agent Spend**: Claude Code vs Codex — which is more cost-effective for your workload?
- **Time-Series Charts**: Daily/weekly/monthly spend trends
- **Budget Alerts**: "Warning: workspace 'production' has used 80% of its weekly budget"
- **Cost Optimization Tips**: "Task X retried 4 times — consider adding more context to the description"

**Budget Controls:**

- Set daily/weekly/monthly limits per workspace
- Hard stop vs soft warning
- Auto-downgrade model when budget is tight (Claude → Haiku)
- Cost estimate before task execution: "This mission will cost approximately $2.40-$3.80"

### 5.10 Flows (Automation Pipelines)

**What it is:** Reusable, event-driven automation pipelines. The "GitHub Actions" of Fennec.

**Why it's 10x:**
Traditional CI/CD is YAML hell. Fennec Flows are:

- **Visual**: Build pipelines by connecting nodes in a canvas
- **AI-Configurable**: "Create a flow that deploys to staging on every merge to main" → done
- **Context-Aware**: Flows can read task status, sprint progress, and cost data
- **Flexible Triggers**: On task completion, on schedule, on chat command, on webhook

**Example Flows:**

```
Mission Complete → Run All Tests → Deploy to Staging → Slack Notification
Sprint Complete → Generate Retrospective → Create Next Sprint → Notify Team
Task Failed 3x → Escalate to Human → Create Debug Thread
PR Merged → Run Integration Tests → Deploy → Monitor for Errors → Rollback if Needed
Daily 9AM → Generate Status Report → Post to Thread
```

**Flow Builder:**
A node-based visual editor (inspired by n8n/Zapier) where:

- Drag nodes from a palette (triggers, actions, conditions, AI steps)
- Connect them with edges
- Configure each node inline
- Test with dry-runs
- Version control flows

### 5.11 Activity Feed

**What it is:** A chronological stream of everything happening in a workspace.

**Current State:** Basic event list with type filtering.

**Next-Gen Vision:**

**Smart Activity:**

- **Grouped by Context**: Instead of a flat list, group by: "Sprint Auth v1" → [3 tasks completed, 1 failed, $2.10 spent]
- **Expandable Detail**: Click to expand any event for full details
- **Threaded Discussion**: Reply to any activity event to start a discussion
- **Filters**: By type, project, time range, agent, cost threshold
- **Digest Mode**: Instead of real-time, get a summary every hour/day
- **Notifications**: Push notifications for important events (task failures, budget alerts, sprint completion)

### 5.12 Settings & Configuration

**Workspace Settings:**

- Default AI model per workspace
- Cost budgets and alerts
- Linked projects and their configurations
- Environment variables and secrets
- Notification preferences
- Theme and display preferences

**Project Settings:**

- Git repository configuration
- AI agent configuration (which model, which executor)
- Execution constraints (max retries, timeout, cost limit per task)
- Code style preferences (for AI-generated code)
- Test requirements (what tests must pass before a task is "done")

**Global Settings:**

- Account and authentication
- API keys for AI providers
- Connected integrations (GitHub, Slack, etc.)
- Default preferences
- Keyboard shortcuts customization

---

## 6. End-to-End Scenarios

### Scenario A: Service Company — Client Meeting → Shipped Feature

```
Monday 10:00 AM — Client call ends

10:02   Open Fennec → "Acme Corp" workspace → New Thread: "Sprint 12 Kickoff"
        Paste meeting notes from Otter.ai transcript

10:03   AI analyzes notes, surfaces:
        → 2 feature requests (CSV export, dashboard filters)
        → 1 bug report (login timeout on mobile)
        → 1 open question (which date format for export?)
        → Proposes 4 tasks with acceptance criteria

10:05   You edit one task's criteria, dismiss one as out-of-scope,
        flag the open question for follow-up, approve the rest
        → 3 tasks created, assigned to Sprint "Week 12"

10:06   Agent starts executing "Fix login timeout" (highest priority)
        Agent starts executing "CSV export" (no dependency)
        "Dashboard filters" queued (depends on CSV export schema)

10:20   Login fix complete → you review diff → approve → PR created
        CSV export in progress → 60% done

10:35   CSV export complete → dashboard filters starts automatically
        You reply to client: "Login fix shipped. Export feature in progress."

11:30   All 3 tasks done. Sprint "Week 12" at 100%.
        Cost for this client session: $1.42

End of week: Export workspace cost summary → attach to client invoice.
```

### Scenario B: Product Company — Team Ideation → Feature Shipped

```
Tuesday 2:00 PM — Product brainstorm

2:00    Open Fennec → "MyApp" workspace → New Thread: "Notification System Brainstorm"
        Start typing ideas back and forth with AI:
        "We need push notifications, email digests, and in-app alerts"
        AI asks: "Should users control frequency per channel?"
        You: "Yes, per-notification-type settings"

2:15    You say: "OK let's plan this"
        AI synthesizes the entire conversation into a TaskProposal:
        → 5 tasks, estimated $2.10 total, ~2 hours of agent time
        → Dependency chain: DB schema → API → email service → push service → settings UI

2:18    You approve all 5 tasks, assign to Sprint "v2.4"
        Agents start on DB schema and API (parallel, no dependency between them)

2:45    DB schema done, API 80% done
        You check in from dashboard — glance at live task stream

3:30    All tasks complete. You review diffs in the kanban Focus view.
        One task needs a tweak — you type feedback in the task's thread,
        agent re-runs with your note, fixes it.

3:45    All tasks approved. 5 PRs ready for merge.
        Sprint "v2.4" complete. Total cost: $1.87.
```

### Scenario C: Solo Dev — Idea → Production in 30 Minutes

```
Open Fennec → Only workspace: "My SaaS"
New Thread: "Add Stripe billing with usage-based pricing"

AI proposes 3 tasks. You approve.
20 minutes later: 3 tasks done, 3 PRs ready.
Review diffs, merge, deploy.

Total time: 30 minutes. Total cost: $0.54.
```

**The common thread across all scenarios:** You never leave Fennec. You never write a spec document in a separate tool. You never manually create Jira tickets. The conversation IS the spec, the proposal IS the backlog, and the agents ARE the engineering team.

---

## 7. UI/UX Design Philosophy

### 7.1 Design Principles

1. **Information Density Over Whitespace**: Every pixel earns its place. Developers love dense, information-rich interfaces (think Bloomberg Terminal, not Apple Music).

2. **Keyboard-First**: Every action is reachable via keyboard. The command bar is the primary interaction mode for power users.

3. **Progressive Disclosure**: Simple by default, powerful on demand. New users see a clean interface. Power users can unlock panels, views, and shortcuts.

4. **Real-Time Everything**: No "refresh" buttons. Everything streams live. WebSocket-first architecture.

5. **Dark Mode Native**: Designed dark-first, with a carefully crafted light mode as an alternative.

6. **Spatial Consistency**: Things that are related are visually close. The layout is predictable — you always know where to look.

7. **Minimal Chrome**: Thin borders, subtle separators, no gratuitous shadows or decorations. Content is king.

### 7.2 Color System

```
Background:     #0A0A0B (near-black)
Surface:        #141416 (card backgrounds)
Surface Hover:  #1C1C1F (interactive elements)
Border:         #2A2A2E (subtle separation)
Text Primary:   #FAFAFA (high contrast)
Text Secondary: #888892 (muted)
Text Tertiary:  #555560 (very muted)

Accent Primary: #FF6B2B (Fennec Orange — the fox)
Accent Success: #22C55E (green — completed, healthy)
Accent Warning: #F59E0B (amber — attention needed)
Accent Danger:  #EF4444 (red — failed, error)
Accent Info:    #3B82F6 (blue — info, running)

Workspace Accents (subtle, per-workspace):
  Workspace 1:  #FF6B2B (orange)
  Workspace 2:  #8B5CF6 (purple)
  Workspace 3:  #06B6D4 (cyan)
  Workspace 4:  #F43F5E (rose)
```

### 7.3 Typography

- **Headings**: Inter or Geist Sans — clean, geometric
- **Body**: Inter — optimized for screen reading at small sizes
- **Code/Terminal**: JetBrains Mono or Geist Mono — clear differentiation of similar characters

### 7.4 Layout Architecture

**Three-Column Layout:**

```
┌──────────┬────────────────────────────────┬──────────────┐
│          │                                │              │
│ Sidebar  │       Main Content             │   Panel      │
│ (240px)  │       (flexible)               │   (360px)    │
│          │                                │   optional   │
│ - Nav    │  - Dashboard                   │              │
│ - WS     │  - Kanban                      │ - Terminal   │
│ - Tree   │  - Sprint View                 │ - Task Detail│
│          │  - Chat                        │ - Diff View  │
│          │  - Flow Builder                │ - Activity   │
│          │                                │              │
└──────────┴────────────────────────────────┴──────────────┘
```

- Sidebar is collapsible (⌘+B)
- Right panel is context-dependent and togglable (⌘+.)
- Main content area uses tabs for multi-view navigation
- Full-screen mode hides both panels (⌘+⇧+F)

### 7.5 Interaction Patterns

**Keyboard Shortcuts:**
| Shortcut | Action |
|----------|--------|
| ⌘+K | Open command bar |
| ⌘+B | Toggle sidebar |
| ⌘+. | Toggle right panel |
| ⌘+N | New thread |
| ⌘+⇧+N | New mission |
| ⌘+T | Toggle terminal |
| ⌘+1-9 | Switch workspace |
| ⌘+⇧+F | Full screen |
| ⌘+Enter | Send/Approve |
| Esc | Close panel/dialog |

**Right-Click Contextual Menus:**
Every entity (task, sprint, project, thread) has a rich context menu with all available actions.

**Drag and Drop:**

- Tasks between kanban columns
- Tasks between sprints
- Projects between workspaces
- Nodes in flow builder

---

## 8. Technical Architecture

### 8.1 Frontend Stack

| Technology                  | Purpose                                                             |
| --------------------------- | ------------------------------------------------------------------- |
| **Next.js 15** (App Router) | Framework — SSR, routing, RSC                                       |
| **React 19**                | UI library                                                          |
| **TypeScript 5**            | Type safety                                                         |
| **Tailwind CSS 4**          | Styling                                                             |
| **Radix UI**                | Accessible primitives                                               |
| **Zustand** or **Jotai**    | Client state management (consider replacing context-heavy approach) |
| **TanStack Query**          | Server state, caching, real-time sync                               |
| **WebSocket** (native)      | Real-time updates                                                   |
| **Framer Motion**           | Animations (subtle, purposeful)                                     |
| **Monaco Editor**           | Code/diff viewing                                                   |
| **ReactFlow**               | Flow builder (node-based editor)                                    |
| **Recharts**                | Charts and data visualization                                       |

### 8.2 Backend Stack (Recommendations)

| Technology         | Purpose                                                |
| ------------------ | ------------------------------------------------------ |
| **Rust** or **Go** | Core API server (performance-critical)                 |
| **PostgreSQL**     | Primary datastore                                      |
| **Redis**          | Caching, pub/sub for real-time                         |
| **SQLite**         | Per-project local task storage (like current approach) |
| **WebSocket**      | Real-time bidirectional communication                  |
| **Docker**         | Agent execution sandboxing                             |
| **S3-compatible**  | Artifact storage (logs, diffs, snapshots)              |

### 8.3 Real-Time Architecture

```
Client (Browser)
    │
    ├── WebSocket ──→ Event Hub ──→ Task Updates
    │                    │          Sprint Changes
    │                    │          Agent Output Streams
    │                    │          Activity Events
    │                    │          Cost Updates
    │                    │
    │                    └──→ Redis Pub/Sub ──→ Other Clients
    │
    └── REST API ──→ CRUD Operations
                     Configuration
                     Batch Queries
```

**Every state change flows through WebSocket in real-time.** The REST API is for initial data loading and mutations. WebSocket is for live updates.

### 8.4 Agent Execution Architecture

```
Mission Input
      │
      ▼
┌─────────────┐
│  Brain       │  (High-capability model: Claude Opus / GPT-4)
│  Agent       │  - Decomposes missions into tasks
│              │  - Plans execution order
│              │  - Reviews agent output
│              │  - Handles escalations
└──────┬──────┘
       │
       ▼
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│  Worker      │     │  Worker      │     │  Worker      │
│  Agent 1     │     │  Agent 2     │     │  Agent 3     │
│ (Claude Code)│     │ (Codex)      │     │ (Custom)     │
│              │     │              │     │              │
│ Task: OAuth  │     │ Task: DB     │     │ Task: Tests  │
└──────────────┘     └──────────────┘     └──────────────┘
       │                    │                    │
       └────────────────────┴────────────────────┘
                            │
                     ┌──────┴──────┐
                     │  Sandbox     │
                     │  (Docker)    │
                     │  Git, FS,    │
                     │  Network     │
                     └─────────────┘
```

**Parallel Execution:** Independent tasks run simultaneously across multiple agents. The Brain Agent coordinates, resolves conflicts, and handles task dependencies.

---

## 9. Information Architecture

### 9.1 Navigation Structure

```
Sidebar Navigation:

[Workspace Selector]       ← Switch between workspaces
─────────────────────
  Dashboard               ← Cockpit overview
  Chat                    ← AI threads (grouped by type)
    ├── Planning
    ├── Review
    └── General
  Tasks                   ← Kanban/Table/Timeline/Graph
  Sprints                 ← Sprint management
    ├── Current Sprint
    └── Past Sprints
  Flows                   ← Automation pipelines
  Activity                ← Event stream
  Costs                   ← Budget and spend tracking
─────────────────────
  Projects                ← Linked repositories
    ├── Project A
    └── Project B
─────────────────────
  Settings                ← Workspace + global config
```

### 9.2 URL Structure

```
/                           → Redirect to last workspace dashboard
/w/:workspaceId             → Dashboard (cockpit)
/w/:workspaceId/chat        → Thread list
/w/:workspaceId/chat/:id    → Thread detail
/w/:workspaceId/tasks       → Task board
/w/:workspaceId/tasks/:id   → Task detail
/w/:workspaceId/sprints     → Sprint list
/w/:workspaceId/sprints/:id → Sprint detail
/w/:workspaceId/flows       → Flow list
/w/:workspaceId/flows/:id   → Flow builder
/w/:workspaceId/activity    → Activity feed
/w/:workspaceId/costs       → Cost dashboard
/w/:workspaceId/projects    → Project list
/w/:workspaceId/settings    → Workspace settings
/settings                   → Global settings
```

---

## 10. Competitive Differentiation

| Capability                             | Terragon                    | Vibe Kanban                | Linear        | Cursor       | **Fennec v2**                                             |
| -------------------------------------- | --------------------------- | -------------------------- | ------------- | ------------ | --------------------------------------------------------- |
| Requirement capture from conversations | None                        | None                       | None          | None         | **AI extracts tasks from meeting notes/conversations**    |
| Task management                        | Thread list                 | Kanban + workspace sidebar | Best-in-class | None         | **Kanban with live agent streams + cost per task**        |
| AI code execution                      | Cloud sandbox agents        | Git worktree + multi-agent | None          | In-editor    | **Autonomous agents with mission decomposition**          |
| Multi-agent support                    | 5 agents                    | 9 agents                   | None          | 1 (parallel) | **Multi-agent with per-task assignment**                  |
| Sprint/cycle management                | None                        | None                       | Cycles        | None         | **Flexible sprints with AI planning + retrospectives**    |
| Cost tracking                          | None                        | None                       | None          | None         | **Per-task, per-workspace cost intelligence**             |
| Workspace isolation                    | None                        | Per-task worktree          | Teams         | None         | **Full client/product isolation with cost tracking**      |
| Automation                             | Cron + PR/issue triggers    | None                       | Basic         | None         | **Visual flow builder with event triggers**               |
| Real-time visibility                   | Chat + terminal             | Chat + diff + preview      | Webhooks      | None         | **Live terminal, multi-agent view, streaming diffs**      |
| GitHub integration                     | Deep (PR, issues, webhooks) | PR creation + status       | Basic         | None         | **PR creation, branch management, webhook triggers**      |
| Requirements → Code pipeline           | Manual                      | Manual                     | Manual        | Manual       | **Conversation → tasks → execution → review in one flow** |

**Fennec's moat:** No other tool connects the full chain from "the client said X in a meeting" to "X is deployed." Terragon is powerful for agent execution but starts at the task level. Vibe Kanban has great workspace isolation but no requirements capture. Linear has beautiful UX but no AI execution. Fennec is the only platform where the entire lifecycle lives in one place — and the Thread is the glue that connects it all.

---

## 11. Phased Roadmap

### Phase 1: Foundation (Weeks 1-4) — "Walk"

**Goal:** The core loop works end-to-end: Thread → Tasks → Execution → Review

- [ ] Thread system with rich input (text, paste notes, file attachments)
- [ ] AI-powered task proposal cards inline in threads (the `/plan` flow)
- [ ] Meeting notes → requirements extraction (`/notes` command)
- [ ] Redesigned Cockpit dashboard with live task stream
- [ ] Command bar (⌘K) with navigation, search, and quick actions
- [ ] Enhanced workspace system (client/product isolation, color accents, cost per workspace)
- [ ] Improved kanban with multiple view modes (kanban + table)
- [ ] Task detail panel with inline diff preview
- [ ] Cost dashboard with per-workspace breakdown
- [ ] WebSocket stability and reconnection handling
- [ ] Keyboard shortcut system (global shortcuts)
- [ ] Dark theme polish and design system

### Phase 2: Intelligence (Weeks 5-8) — "Run"

**Goal:** AI gets smarter, execution gets faster, visibility gets deeper

- [ ] Conversation-aware task extraction (AI identifies requirements as you talk, not just on command)
- [ ] Decision log per thread (AI tracks decisions and scope boundaries)
- [ ] Sprint intelligence (auto-planning, velocity tracking, burndown)
- [ ] Live Terminal panel with streaming agent output
- [ ] Multi-agent coordination (parallel task execution)
- [ ] Smart activity feed with grouping and digest mode
- [ ] Budget controls with alerts and auto-downgrade
- [ ] Graph view for task dependencies
- [ ] Sprint retrospective generation
- [ ] Workspace cost export (for client billing)

### Phase 3: Automation (Weeks 9-12) — "Fly"

**Goal:** Flows, integrations, and self-operating capabilities

- [ ] Flow builder (visual, node-based)
- [ ] Event triggers (task completion, schedule, webhook, chat)
- [ ] Built-in flow templates (deploy, test, notify)
- [ ] GitHub integration (PR creation, branch management)
- [ ] Slack/Discord notifications
- [ ] Workspace templates
- [ ] Multi-agent split-screen terminal
- [ ] Cost optimization suggestions (AI-powered)
- [ ] Export/import workspace configurations

### Phase 4: Scale (Weeks 13+) — "Soar"

**Goal:** Multi-user, team, and enterprise features

- [ ] Team collaboration (multi-user workspaces)
- [ ] Role-based access control
- [ ] Organization management
- [ ] Audit logging
- [ ] Custom agent integration API
- [ ] Plugin system for custom flow nodes
- [ ] Self-hosting guide and Docker Compose
- [ ] API documentation and SDK
- [ ] Performance optimization for 1000+ tasks

---

## 12. Success Metrics

| Metric                                          | Target          | Why                                                    |
| ----------------------------------------------- | --------------- | ------------------------------------------------------ |
| Time from conversation to running tasks         | <5 minutes      | The core promise — conversation becomes execution fast |
| Time from meeting notes paste to task proposals | <30 seconds     | Service company workflow must feel instant             |
| Task completion rate (AI)                       | >85%            | Reliability of autonomous execution                    |
| Cost per task (average)                         | <$0.20          | Economic viability for both product and service use    |
| Daily active workspace sessions                 | >3 per user     | Engagement and stickiness                              |
| Sprint velocity trend                           | Increasing      | Platform helps users ship faster                       |
| Command bar usage                               | >60% of actions | Power users embracing keyboard-first                   |
| Mean time to task failure resolution            | <5 minutes      | Quick retry/debug loop                                 |
| % of tasks originating from threads             | >70%            | Threads are actually being used as the entry point     |

---

## 13. Open Questions

1. **Meeting integration depth**: Should Fennec connect directly to Zoom/Google Meet/Teams for real-time transcription, or is paste-in good enough for v1?
2. **Client access**: Should service companies be able to give clients read-only access to their workspace (see progress, approve proposals)?
3. **Persistence Model**: Should workspaces be purely server-side, or support offline-first with local SQLite?
4. **Collaboration**: How important is real-time multi-user editing within a thread? Or is async (one person at a time) sufficient?
5. **Git Integration Depth**: Should Fennec manage branches/PRs, or leave that to GitHub?
6. **Voice input**: Should threads support voice-to-text directly (speak your requirements instead of typing)?

---

## 14. Appendix: Inspiration Sources

- **Terragon OS**: Agent-based task execution, Docker deployment, multi-project management
- **Vibe Kanban**: Workspace concept, kanban UX, clean board design
- **Linear**: Best-in-class issue tracking UX, keyboard shortcuts, cycles
- **Vercel**: Dashboard design, deployment UX, real-time logs
- **Railway**: Project organization, service graphs, resource monitoring
- **Raycast**: Command palette, extensibility, speed
- **Figma**: Real-time collaboration, spatial interface, multiplayer UX
- **n8n/Zapier**: Visual automation builders, trigger-action patterns
- **Bloomberg Terminal**: Information density, keyboard-driven workflow
- **Aviation Cockpits**: Every indicator earns its place, situational awareness

---

_This PRD is a living document. It will evolve as we build, learn, and discover what users actually need. The north star remains constant: reduce the distance between developer intent and production software to near-zero._
