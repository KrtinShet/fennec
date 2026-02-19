# Flow Editor — Future Specification

> This document captures the intended design for a visual Flow Editor feature, deferred per [ADR-001](../adr/ADR-001-defer-flow-editor.md). It serves as a reference for future implementation when the conditions for reversal are met.

## 1. Feature Requirements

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

## 2. Architecture Recommendations

### Integration with Threads (E38)

Flows should be modeled as **thread templates**. When a flow is triggered:

1. The system creates a new thread with the flow's name and context
2. Each flow step maps to a thread turn or task within that thread
3. The thread provides the conversation history, audit trail, and real-time updates

This unifies the two paradigms: flows define the _structure_, threads provide the _execution context_. Users see flow runs as specialized threads in their thread list.

### Integration with Agent Protocol (E47)

Flow action nodes that invoke AI (e.g., `ai_step`, `run_task`) should use the agent-agnostic protocol from E47:

- Flow steps send work via the protocol's message format
- The runtime registry resolves which agent handles each step
- Step outputs are captured as protocol response messages
- This ensures flows benefit from any agent backend (Claude, GPT, local models)

### State Management

The Flow Editor frontend should source all state from the normalized TanStack Query cache established in E46:

- Flow definitions stored server-side, fetched via React Query hooks in `apps/web/src/api/flow.ts`
- Editor canvas state (node positions, zoom, selection) is local component state only
- Flow run status streamed via WebSocket and merged into the query cache
- No Zustand or separate store for flow state

### Rendering Library

Evaluate `@xyflow/react` (formerly React Flow) as the primary candidate:

- Mature, well-maintained library with React 19 compatibility
- Built-in support for custom nodes, edges, handles, and minimap
- Good performance for graphs up to ~200 nodes
- Alternatives to evaluate: `reactflow` (older API), `elkjs` for auto-layout, custom SVG/Canvas if performance demands exceed xyflow's limits

## 3. Lessons Learned

### What Worked in the Partial Implementation

- **API route structure** — The RESTful API surface (`/projects/:id/flows`, `/flows/:id/runs`, `/flow-runs/:id/steps`) was well-organized. The preserved 501 stubs (E43-S03) retain this contract.
- **Flow engine execution model** — The recursive `executeNode` pattern with edge-following, condition branching, and approval gate pausing was architecturally sound.
- **Approval gate pattern** — The `FlowPausedError` mechanism for suspending execution at human checkpoints was clean and effective.
- **Cron scheduling** — The `calculateNextRun` utility for 5-field cron expressions was correct and well-tested.

### What Was Problematic

- **Dual UI paradigm** — Having both threads and flows as top-level navigation items confused the UX hierarchy. Users didn't know when to use threads vs. flows for the same job (defining multi-step work).
- **State management complexity** — Flow editor state (canvas, nodes, edges) lived outside the main state management pattern, creating a parallel data flow that was hard to keep in sync.
- **Webhook-to-flow bridge** — The `triggerFlowsFromWebhook` function in `github-webhook.ts` tightly coupled webhook processing to flow execution. Future implementation should use the event bus (E39) instead of direct function calls.
- **Template system** — Flow templates were stored as database rows but lacked versioning, categorization, or a way to update instances when templates changed.

### API Patterns to Preserve vs. Redesign

| Pattern                               | Verdict  | Notes                                                              |
| ------------------------------------- | -------- | ------------------------------------------------------------------ |
| `/projects/:projectId/flows` CRUD     | Preserve | Clean REST structure                                               |
| `/flows/:id/runs`                     | Preserve | Good for run history                                               |
| `/flow-runs/:id/steps`                | Preserve | Step-level inspection                                              |
| `/flow-approvals/:id/approve\|reject` | Redesign | Should integrate with a general approval system, not flow-specific |
| `/flow-templates`                     | Redesign | Needs versioning, categories, workspace scoping                    |
| Webhook-to-flow bridge                | Redesign | Use event bus instead of direct coupling                           |

## 4. Prerequisites and Dependencies

### Phase 12 Epics That Must Complete First

| Epic                                        | Why Required                                                         |
| ------------------------------------------- | -------------------------------------------------------------------- |
| E38 — Thread & Execution Context Separation | Flows create threads; thread model must be stable                    |
| E39 — Event-Driven Architecture             | Flow triggers should use the event bus, not direct function calls    |
| E46 — Frontend State Simplification         | Flow editor state must follow the normalized cache pattern           |
| E47 — Agent-Agnostic Protocol               | AI steps in flows must use the protocol for agent-agnostic execution |

### Minimum Viable Feature Set (v1)

1. Manual trigger only (no cron or webhook triggers in v1)
2. Linear flows only (no condition branching in v1)
3. Three action types: `ai_step`, `create_thread`, `send_notification`
4. Run history with step-level status
5. One approval gate type (simple approve/reject)
6. No templates in v1 (users build flows from scratch)

### Phased Rollout Strategy

1. **Internal** — Fennec team uses flows to automate its own development processes (sprint setup, PR review, deployment). Validates the UX and catches bugs before external exposure.

2. **Beta** — Selected users get access with a feature flag. Collect feedback on the visual editor UX, template needs, and common automation patterns.

3. **GA** — Full release with templates, all trigger types, condition branching, and comprehensive documentation.

### Estimated Scope

A full Flow Editor implementation is estimated at 4-6 stories:

1. Flow Editor canvas (visual node editing with xyflow)
2. Flow CRUD + run engine (reactivate API stubs, restore engine logic)
3. Trigger system (manual, cron, webhook, event-driven)
4. Approval gates + notification integration
5. Template system with versioning
6. Run monitoring dashboard

## References

- [ADR-001: Defer Flow Editor](../adr/ADR-001-defer-flow-editor.md)
- [E43 Epic — Flow Editor Strategic Deferral](../project-management/phase-12-re-architecture/epics/epic-43-flow-editor-deferral/README.md)
- [E43-S03 — Preserve API Stubs](../project-management/phase-12-re-architecture/epics/epic-43-flow-editor-deferral/stories/story-e43-s03-preserve-api-stubs/README.md)
