# Fennec Self-Hosting Roadmap

> How Fennec goes from broken to self-developing. This document is the source of truth for the 3-stage plan to make Fennec develop itself.
>
> **Read this first in every new session.** It tells you where we are, what's next, and how to proceed.

---

## Current Status

- **Stage 1**: COMPLETE — Audit done, all 160+ issues resolved in Phase 11 (7 epics, 23 stories, 3 sprints)
- **Stage 2**: READY TO START — All gate criteria met, pipeline functional
- **Stage 3**: NOT STARTED — Blocked on Stage 2 validation

---

## The Vision

Fennec is an AI-native dev OS that manages the full software delivery lifecycle. The ultimate proof of Fennec is Fennec developing itself. We're getting there in 3 stages.

---

## Stage 1: Audit & Fix the Critical Path

**Status**: COMPLETE (2026-02-17)

### What Happened

1. **6 parallel audit agents** scanned the entire codebase (2026-02-17)
2. Found **~160 unique issues** (17 Critical, 43 High, 75 Medium, 48 Low)
3. Results documented in [`docs/AUDIT-REPORT.md`](./AUDIT-REPORT.md)
4. Phase 11 project plan created with 7 epics, 23 stories, ~109 tasks across 3 sprints
5. **7 parallel agent teams** executed all fixes across 3 sprints
6. All 160+ issues resolved, 275+ tests passing, build clean

### Artifacts

| Artifact                  | Path                                                                                   |
| ------------------------- | -------------------------------------------------------------------------------------- |
| Audit Report              | `docs/AUDIT-REPORT.md`                                                                 |
| Phase 11 Plan             | `docs/project-management/phase-11-codebase-hardening/README.md`                        |
| Sprint 17 (Critical Path) | `docs/project-management/phase-11-codebase-hardening/sprints/sprint-17-critical-path/` |
| Sprint 18 (Correctness)   | `docs/project-management/phase-11-codebase-hardening/sprints/sprint-18-correctness/`   |
| Sprint 19 (Robustness)    | `docs/project-management/phase-11-codebase-hardening/sprints/sprint-19-robustness/`    |

### Execution Summary

All 3 sprints completed in a single session using 7 parallel agent teams:

**SPR-17 (Critical Path)** — DONE:

- **E31**: Execution Pipeline Fixes (14 issues) — Thread locks release in finally block, sandbox persists across turns, daemon uses Unix socket health check, dual processors coordinate via shared lock, immediate turn dispatch
- **E32**: Security & Authorization (8 issues) — Project IDOR closed with verifyWorkspaceMembership, 5 services have ownership checks, API keys moved from localStorage to server, shell injection fixed with execFileSync, daemon token validated at startup
- **E33**: CLI Auth & MCP Fixes (5 issues) — Auth status uses authenticated ApiClient, MCP reads config.json (not credentials.json), MCP uses apiEndpoint field, session status fixed (no double-unwrap), relativeTime handles future dates

**SPR-18 (Correctness)** — DONE:

- **E34**: API Server Correctness (10 issues) — Error classes extend AppError, flow routes have try/catch, CLI thread creation resolves workspaceId, automation validation fixed, 20 new tests added
- **E35**: Web Frontend UX Fixes (10 issues) — Single shared WebSocket via WebSocketProvider, all 10 workspaces[0] replaced with useWorkspace(), useCreateTask sends model+agentHarness, useCreateFlow wired up, sidebar uses Next.js Link, no artificial delays

**SPR-19 (Robustness)** — DONE:

- **E36**: DB Schema & Package Infra (13 issues) — All timestamps use withTimezone, financial amounts use numeric(10,2), workspaceMember unique constraint, 22 schema files fixed, realtime channel memory leaks fixed
- **E37**: Types & Dead Code Cleanup (14 issues) — 16 new type definition files, vitest added to @fennec/utils, ORPC client removed (34 npm packages), resolve-project-id extracted, fetcher.ts deleted

### Stage 1 → Stage 2 Gate

All gate criteria met:

- [x] `fennec auth login` authenticates and saves token correctly
- [x] `fennec auth status` validates the saved token
- [x] Fennec MCP server (`fennec_send_message`, `fennec_list_tasks`, `fennec_create_task`) reads correct config and connects to API
- [x] Thread messaging works: send message → brain decomposes → tasks created
- [x] Task execution works: task queued → sandbox provisioned → daemon starts → agent runs → output streams back
- [x] Thread locks release after execution (no 24h blocking)
- [x] Sandbox persists across turns (no re-provisioning)

---

## Stage 2: Dogfooding Loop (Claude uses Fennec to develop Fennec)

**Status**: READY TO START — All Stage 1 gate criteria met.

### Concept

Instead of Claude editing code directly, Claude uses Fennec's own tools (CLI + MCP server) to manage and execute remaining fixes. Every fix goes through Fennec's pipeline, which validates the pipeline under real load.

### Workflow

```
┌─────────────────────────────────────────────────────────────────┐
│ For each remaining fix (SPR-18 + SPR-19 stories):              │
│                                                                 │
│ 1. Claude creates thread via fennec_send_message:               │
│    "Fix: [description of the bug with file paths]"              │
│                                                                 │
│ 2. Fennec brain agent decomposes → creates tasks                │
│                                                                 │
│ 3. Tasks execute in sandboxes (worker agents)                   │
│                                                                 │
│ 4. Claude monitors via fennec_list_tasks / fennec_get_context   │
│                                                                 │
│ 5. If task fails → Claude sends follow-up in thread             │
│    If task succeeds → Claude verifies via pnpm test             │
│                                                                 │
│ 6. Claude commits the working changes                           │
│                                                                 │
│ 7. Any NEW bugs found during this process become new threads    │
│    (the loop tightens)                                          │
└─────────────────────────────────────────────────────────────────┘
```

### What This Validates

| Component               | How It's Tested                                        |
| ----------------------- | ------------------------------------------------------ |
| Brain agent             | Does it decompose bug descriptions into correct tasks? |
| Sandbox provisioning    | Do sandboxes spin up reliably? Persist across turns?   |
| Daemon message delivery | Do agent outputs stream back correctly?                |
| Thread state machine    | Does working → awaiting_input → working cycle work?    |
| MCP server              | Do the tools return useful data?                       |
| Real-time streaming     | Does the web UI update live?                           |
| Queue processor         | Does concurrency control work under load?              |
| Cost tracking           | Are costs recorded accurately?                         |

### Expected Progression

- **Cycle 1-3**: Many manual corrections needed. Brain agent makes mistakes on file paths or approach. Pipeline may have residual bugs.
- **Cycle 4-8**: Brain agent handles straightforward fixes. Human only intervenes for complex multi-file changes.
- **Cycle 9+**: Most fixes go through without human correction. Pipeline is stable.

### Stage 2 → Stage 3 Gate

Stage 3 begins when:

- [ ] Brain agent reliably decomposes bug descriptions into correct tasks (>70% first-attempt success)
- [ ] Worker agents fix issues without human correction (>70% of the time)
- [ ] Pipeline runs unattended for extended periods without crashing
- [ ] Cost tracking works (we know how much each fix costs)
- [x] All Phase 11 issues are resolved

---

## Stage 3: Self-Hosting (Fennec develops Fennec autonomously)

**Status**: NOT STARTED — Blocked on Stage 2 validation.

### Concept

Fennec autonomously identifies issues, creates threads, decomposes into tasks, executes fixes, and creates PRs. Humans only review PRs.

### Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│                    Fennec Self-Hosting Loop                       │
│                                                                  │
│  ┌─────────────┐    ┌──────────────┐    ┌───────────────────┐   │
│  │ Audit Agent  │───>│ Brain Agent   │───>│ Worker Agents     │   │
│  │ (scheduled)  │    │ (decomposes)  │    │ (execute in       │   │
│  │              │    │              │    │  sandboxes)        │   │
│  └─────────────┘    └──────────────┘    └───────────────────┘   │
│        │                                         │               │
│        │              ┌──────────────┐           │               │
│        └──────────────│ Quality Gate │<──────────┘               │
│                       │ (tests pass?)│                           │
│                       └──────┬───────┘                           │
│                              │                                   │
│                       ┌──────▼───────┐                           │
│                       │  Create PR   │                           │
│                       └──────┬───────┘                           │
│                              │                                   │
│                       ┌──────▼───────┐                           │
│                       │ Human Review │  <── Only human touchpoint│
│                       └──────────────┘                           │
└──────────────────────────────────────────────────────────────────┘
```

### Components to Build (Phase 12)

1. **Automated Audit Loop**
   - Scheduled Fennec thread runs codebase audits (like the 6-agent audit we did manually)
   - Triggered by schedule (daily/weekly) or git push webhook
   - Creates threads for each new issue found

2. **Issue-to-Fix Pipeline**
   - GitHub issue → webhook → Fennec thread
   - Brain agent reads issue, explores codebase, decomposes into tasks
   - Worker agents execute in sandboxes
   - PR created automatically

3. **Quality Gates**
   - Every PR must pass: `pnpm build && pnpm typecheck && pnpm lint && pnpm test`
   - Agent runs acceptance criteria verification before PR
   - 3 retry attempts before flagging for human intervention

4. **Continuous Improvement Agent** (aspirational)
   - Meta-agent watches other agents' performance
   - Tracks success rate, common failures, iteration counts
   - Creates improvement threads to optimize the system

### Key Difference Between Stages

| Aspect                 | Stage 1             | Stage 2                     | Stage 3                    |
| ---------------------- | ------------------- | --------------------------- | -------------------------- |
| **Who drives**         | Human (Claude Code) | Human via Fennec            | Fennec itself              |
| **Who finds bugs**     | Manual audit        | Human during dogfooding     | Automated audit agent      |
| **Who decomposes**     | Human reads task.md | Brain agent (human reviews) | Brain agent (autonomous)   |
| **Who fixes**          | Human edits code    | Worker agents in sandboxes  | Worker agents in sandboxes |
| **Who reviews**        | Human verifies      | Human verifies output       | Human reviews PRs only     |
| **Intervention level** | Per-line            | Per-task                    | Per-PR                     |

---

## Key Reference Files

| What                       | Where                                                           |
| -------------------------- | --------------------------------------------------------------- |
| This roadmap               | `docs/SELF-HOSTING-ROADMAP.md`                                  |
| Audit report (all bugs)    | `docs/AUDIT-REPORT.md`                                          |
| Phase 11 plan              | `docs/project-management/phase-11-codebase-hardening/README.md` |
| Project management index   | `docs/project-management/README.md`                             |
| CLAUDE.md (codebase guide) | `CLAUDE.md`                                                     |
| System design docs         | `docs/system-design/`                                           |

## For Future Claude Sessions

When starting a new session to continue this work:

1. **Read this file first** (`docs/SELF-HOSTING-ROADMAP.md`)
2. Check the "Current Status" section at the top
3. Read the relevant stage section for what to do next
4. Read the specific sprint/story task files for implementation details
5. After completing work, update the "Current Status" section and check off gate items
