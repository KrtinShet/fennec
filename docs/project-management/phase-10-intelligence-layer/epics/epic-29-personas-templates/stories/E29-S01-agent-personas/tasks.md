# E29-S01 Task Breakdown

## T1: Database Schema

- [x] Create `agent_persona` table in `packages/db/src/schema/agent-persona.ts`: id, workspaceId, name, description, avatarUrl (nullable), systemPrompt (text), modelOverride (nullable), harnessOverride (nullable), skillIds (JSONB string[]), toolPermissions (JSONB), createdAt, updatedAt
- [x] Add index on workspaceId
- [x] Export from `@fennec/db`, run `pnpm db:push`

## T2: Persona Service & API

- [x] Create `apps/api/src/services/persona.ts` with CRUD operations: list, create, update, delete
- [x] Create `apps/api/src/routes/persona.ts` with REST endpoints: GET/POST/PUT/DELETE `/workspaces/:workspaceId/personas`
- [x] Add `getPersonaContext({ db, personaId })` — returns the persona's system prompt + resolved skills for injection

## T3: Persona Injection

- [x] Modify the agent system prompt composition in the daemon/dispatch pipeline
- [x] When a thread or task has an assigned persona: compose prompt as: base prompt + persona system prompt + persona skills + workspace skills + project skills
- [x] Add `personaId` field to thread and task schemas (nullable FK)
- [x] Add persona selector in thread creation and task creation UIs

## T4: Persona Management UI

- [x] Add "Personas" section in workspace settings under AI & Agents tab
- [x] List existing personas with name, description, model override
- [x] Create/edit form with: name, description, avatar upload, system prompt editor (textarea with preview), model selector, harness selector, skill multi-select
- [x] Delete persona with confirmation

## T5: Testing

- [x] Service test: CRUD operations
- [x] Test persona injection: agent system prompt includes persona content
- [x] Test composition order: base + persona + skills

---

Total Estimate: 3 days
