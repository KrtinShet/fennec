# Sprint 16 - Execution Plan

## Week 9: Webhook Bridge, Personas & Templates

### Day 1-2: Webhook Flow Bridge (E28-S04)

1. **Create webhook ingestion endpoint** — `POST /api/webhooks/:workspaceId/:hookId` that receives external webhook payloads (GitHub, generic) and normalizes into flow trigger events
2. **GitHub webhook handler** — Parse GitHub webhook events (push, PR opened, PR merged, issue created) into structured flow trigger payloads with relevant metadata
3. **Webhook-to-flow mapping** — Configuration that maps webhook event types to flow definitions. Stored in workspace settings
4. **Webhook management UI** — Settings page to create webhook endpoints, view recent deliveries, and map events to flows

### Day 2-4: Agent Personas (E29-S01)

5. **Add personas table** — `packages/db/src/schema/personas.ts` with fields: `id`, `workspaceId`, `name`, `avatar` (URL or emoji), `role` (e.g., "Senior Engineer", "QA Specialist"), `instructions` (markdown), `isDefault`, `createdAt`, `updatedAt`
6. **Personas API** — CRUD endpoints under `/api/workspaces/:workspaceId/personas`
7. **Persona injection into agent prompts** — When a task is assigned a persona (or workspace default applies), inject persona instructions into the agent system prompt alongside skills
8. **Persona assignment UI** — Dropdown in task creation/edit to assign a persona. Default persona configurable in workspace settings
9. **Built-in persona templates** — Pre-built personas: "Full-Stack Developer", "Code Reviewer", "DevOps Engineer", "Technical Writer"

### Day 4-5: Workspace Templates (E29-S02)

10. **Define template schema** — JSON schema for workspace templates: `{ name, description, projects[], skills[], personas[], flows[], settings }`. Templates stored as static JSON files in `packages/templates/`
11. **Template application service** — Service that takes a template and seeds a new workspace: creates projects, skills, personas, flows, and configures settings
12. **Built-in templates** — Create 3 templates:
    - **Solo Developer** — Single project, coding-focused skills, full-stack persona
    - **Team Project** — Multiple projects (frontend, backend, infra), team-oriented skills, specialized personas
    - **Open Source** — Public project structure, contribution guidelines skill, maintainer persona, GitHub webhook flow
13. **Template selection in workspace creation** — Add template picker step to workspace creation flow. "Blank" option for no template

## Week 10: E2E Testing & Onboarding

### Day 1-3: E2E Testing Suite (E30-S01)

14. **E2E test infrastructure** — Playwright test setup with:
    - Auth helper (login, get session)
    - Workspace factory (create test workspace with seed data)
    - Agent execution mock (deterministic responses for E2E)
    - Cleanup hooks (delete test data after suite)
15. **Core journey tests** — Write E2E tests for:
    - Sign up → create workspace → create project → create thread → send message
    - Agent creates tasks via MCP → tasks queued in sprint
    - Task execution → cascade → sprint completion
    - Skills CRUD → verify injection in agent context
    - `fennec launch` → session → post-sync (CLI E2E with mock harness)
16. **Integration journey tests** — Write E2E tests for:
    - Flow creation → trigger → execution → completion
    - Slack notification delivery (mocked)
    - Webhook ingestion → flow trigger
    - MCP server tool calls
17. **CI pipeline integration** — Add E2E test stage to CI pipeline, run on PR and main branch pushes

### Day 3-5: Onboarding & Documentation (E30-S02)

18. **Onboarding wizard component** — Multi-step wizard shown on first login:
    - Step 1: Welcome + workspace name
    - Step 2: Template selection (or blank)
    - Step 3: Connect GitHub (optional)
    - Step 4: Create first thread with guided mission prompt
19. **Onboarding state tracking** — Track onboarding completion in user settings. Show wizard until all steps completed or explicitly dismissed
20. **Feature documentation** — Update docs for all Phase 10 features:
    - Context compiler & intelligence loop
    - `fennec launch` CLI usage
    - Skills & knowledge system
    - MCP server setup
    - Flow engine & integrations
    - Personas & templates
21. **Launch polish** — Final UI review, loading states, error messages, empty states for all new features. Fix any visual regressions

## Final Verification

22. **Full regression test** — Run complete E2E suite, fix any failures
23. **Performance check** — Verify no performance regressions in thread loading, task execution, and real-time updates
24. **Security audit** — Review all new API endpoints for auth, input validation, and injection vulnerabilities
