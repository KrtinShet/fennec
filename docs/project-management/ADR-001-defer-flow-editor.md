# ADR-001: Defer Flow Editor Implementation

## Status

Accepted

## Date

2026-02-19

## Context

Fennec v2 originally included a Flow Editor feature — a visual workflow builder that allowed users to create automation pipelines via drag-and-drop (using `@xyflow/react`). The feature spanned 18+ files across the codebase:

- `apps/web/src/components/flow-editor/` (6 files) — visual editor with action, condition, and trigger nodes
- `apps/web/src/components/flows/` (7 files) — flow listing, config forms, run monitors, approval cards
- `apps/web/src/types/flow.ts` and `apps/web/src/api/flow.ts` — types and data hooks
- `apps/api/src/routes/flow.ts`, `apps/api/src/services/flow.ts`, `apps/api/src/services/flow-engine.ts` — backend routes and execution engine

The Flow Editor was designed to let users visually compose multi-step workflows: event triggers, conditional branching, AI-powered steps, and approval gates.

### Alternatives Considered

1. **Keep the Flow Editor alongside threads** — Maintain both paradigms. Rejected because it creates two competing interaction models for the same job (defining and executing sequences of operations), doubles frontend complexity, and fragments the user experience.

2. **Replace threads with the Flow Editor** — Make flows the primary interaction model. Rejected because threads are more natural for AI-native development — users describe intent in conversation, and the system structures it into executable work. Visual flow builders add friction for the common case.

3. **Defer the Flow Editor** (chosen) — Remove UI entry points, preserve API stubs for future use, document the decision, and focus engineering effort on higher-ROI work.

## Decision

Defer the Flow Editor feature. Specifically:

1. **Threads subsume the flow use case.** In Fennec's model, users express intent via conversation threads, which the system converts into structured tasks with dependency ordering. This achieves the same outcome as a visual flow builder — defining multi-step execution sequences — without requiring users to learn a separate visual paradigm.

2. **Maintenance cost is unjustified.** The Flow Editor adds 18+ files and the `@xyflow/react` dependency to the frontend. This code must be maintained, tested, and kept compatible with React 19 and Next.js 16 — all for a feature that duplicates thread-driven execution.

3. **Scope prioritization favors other work.** Engineering effort is better spent on the context compilation pipeline (E42), observability (E45), unified auth (E44), and frontend state simplification (E46) — all of which directly improve the core thread-based execution path.

4. **No users depend on it.** The Flow Editor has never been deployed to production. Removing it has zero user impact.

## Consequences

### Gains

- Reduced codebase size (~18 files, ~3000 LOC removed from frontend)
- Removal of `@xyflow/react` dependency
- Simpler frontend architecture with a single interaction paradigm (threads)
- Fewer components to test and maintain during React/Next.js upgrades
- Engineering focus on higher-ROI features

### Losses

- No visual workflow editing capability
- Users who prefer visual pipeline builders over conversational interfaces cannot use their preferred paradigm
- Mitigated by: thread-driven workflows achieve the same functional outcome

### Neutral

- API stubs are preserved (E43-S03) so the backend contract exists if the feature is reintroduced
- A future spec document (E43-S04) captures implementation guidance for when the feature is warranted

## Conditions for Reversal

The Flow Editor should be reconsidered when ANY of the following conditions are met:

1. **User research indicates demand** — Qualitative or quantitative data shows that >30% of target users prefer visual workflow builders over conversational task definition.

2. **Complex multi-branch workflows emerge** — If thread-based execution proves insufficient for workflows with complex conditional branching (e.g., 5+ branches, nested conditions, parallel execution paths), a visual editor may be more appropriate.

3. **Third-party integration orchestration** — If Fennec needs to orchestrate complex multi-service integrations (CI/CD pipelines, deployment workflows) where visual representation of data flow between services adds significant clarity.

4. **The codebase stabilizes** — Once the core platform (threads, tasks, sandboxes, daemon) is mature and well-tested, the marginal cost of maintaining a parallel UI paradigm decreases.

## References

- [E43 Epic — Flow Editor Strategic Deferral](../project-management/phase-12-re-architecture/epics/epic-43-flow-editor-deferral/README.md)
- [E43-S04 — Future Spec Document](../project-management/phase-12-re-architecture/epics/epic-43-flow-editor-deferral/stories/story-e43-s04-future-spec-document/README.md)
- [Flow Editor Future Spec](../system-design/flow-editor-future-spec.md)
