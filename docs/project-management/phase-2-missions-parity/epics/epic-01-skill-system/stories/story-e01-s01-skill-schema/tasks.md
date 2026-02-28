# E01-S01 Task Breakdown

## T1. Skill File Format

- [ ] Define SKILL.md YAML frontmatter schema: `name`, `description`, `tags[]`, `userInvocable` (bool), `autoInvocable` (bool), `scope` (workflow|expertise|hybrid), `fileConstraints[]`, `verificationCommands[]`
- [ ] Define markdown body structure: instructions section, references section, verification section
- [ ] Create example skill files for testing: `test-runner.md`, `api-endpoint.md`, `migration.md`
- [ ] Add Zod validation schema for frontmatter parsing

## T2. Database Schema

- [ ] Add `skills` table to `packages/db/src/schema.ts`: id, projectId (nullable — null = global), name, description, tags (jsonb), content (full markdown), scope, autoInvocable, userInvocable, fileConstraints (jsonb), verificationCommands (jsonb), version, createdAt, updatedAt
- [ ] Add `skill_invocations` table: id, skillId, taskId, sessionId, invocationType (auto|user|composed), result (success|failure), createdAt
- [ ] Run drizzle-kit generate for migration
- [ ] Push schema to DB

## T3. TypeScript Types & Service

- [ ] Create `apps/daemon/src/services/skill-service.ts` with: `SkillService` class
- [ ] Implement `parseSkillFile(content: string): ParsedSkill` — parse YAML frontmatter + markdown body
- [ ] Implement `validateSkill(skill: ParsedSkill): ValidationResult` — check required fields, valid scope, etc.
- [ ] Create `apps/daemon/src/stores/skill-store.ts` implementing: list, get, create, update, delete, findByTags, findByProject

## T4. API Routes

- [ ] Create `apps/daemon/src/routes/skills.ts`
- [ ] `GET /api/skills` — List skills (filter: ?projectId, ?tags, ?scope)
- [ ] `GET /api/skills/:id` — Get skill by ID
- [ ] `POST /api/skills` — Create skill from parsed SKILL.md content
- [ ] `PATCH /api/skills/:id` — Update skill
- [ ] `DELETE /api/skills/:id` — Delete skill
- [ ] `GET /api/skills/:id/invocations` — List invocation history
- [ ] Mount routes in daemon server.ts
- [ ] Wire `fennec_execute` MCP access (skills.list, skills.get, skills.create, etc.)

## T5. Tests

- [ ] Unit tests for `parseSkillFile` (valid, invalid, missing fields)
- [ ] Unit tests for `validateSkill`
- [ ] Store tests for CRUD operations
- [ ] Route handler tests (list, get, create, update, delete)

---

Total Estimate: 2-3 days
