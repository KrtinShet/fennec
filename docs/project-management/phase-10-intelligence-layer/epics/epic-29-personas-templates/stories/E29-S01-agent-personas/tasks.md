# E29-S01 Task Breakdown

## T1: Database Schema

- [ ] Create `agent_persona` table in `packages/db/src/schema/agent-persona.ts`: id, workspaceId, name, description, avatarUrl (nullable), systemPrompt (text), modelOverride (nullable), harnessOverride (nullable), skillIds (JSONB string[]), toolPermissions (JSONB), createdAt, updatedAt
- [ ] Add index on workspaceId
- [ ] Export from `@fennec/db`, run `pnpm db:push`

## T2: Persona Service & API

- [ ] Create `apps/api/src/services/persona.ts` with CRUD operations: list, create, update, delete
- [ ] Create `apps/api/src/routes/persona.ts` with REST endpoints: GET/POST/PUT/DELETE `/workspaces/:workspaceId/personas`
- [ ] Add `getPersonaContext({ db, personaId })` — returns the persona's system prompt + resolved skills for injection

## T3: Persona Injection

- [ ] Modify the agent system prompt composition in the daemon/dispatch pipeline
- [ ] When a thread or task has an assigned persona: compose prompt as: base prompt + persona system prompt + persona skills + workspace skills + project skills
- [ ] Add `personaId` field to thread and task schemas (nullable FK)
- [ ] Add persona selector in thread creation and task creation UIs

## T4: Persona Management UI

- [ ] Add "Personas" section in workspace settings under AI & Agents tab
- [ ] List existing personas with name, description, model override
- [ ] Create/edit form with: name, description, avatar upload, system prompt editor (textarea with preview), model selector, harness selector, skill multi-select
- [ ] Delete persona with confirmation

## T5: Testing

- [ ] Service test: CRUD operations
- [ ] Test persona injection: agent system prompt includes persona content
- [ ] Test composition order: base + persona + skills

---

Total Estimate: 3 days
