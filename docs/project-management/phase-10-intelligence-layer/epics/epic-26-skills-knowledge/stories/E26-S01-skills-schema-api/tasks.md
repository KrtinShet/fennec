# E26-S01: Tasks

## T1: Database Schema

- [ ] Create `workspace_skill` table in `packages/db/src/schema/skill.ts`: id, workspaceId, name, description, type (instruction | rule | template), content (text), scope (workspace | project | agent_type), enabled (boolean), priority (integer), createdAt, updatedAt
- [ ] Create `project_skill` table: id, projectId, workspaceSkillId (nullable FK), name, contentOverride (nullable), enabled, createdAt, updatedAt
- [ ] Add indexes on workspaceId, projectId
- [ ] Export from `@fennec/db`
- [ ] Run `pnpm db:push` to push schema

## T2: API Service

- [ ] Create `apps/api/src/services/skill.ts`
- [ ] `listSkills({ db, workspaceId })`: list all workspace skills
- [ ] `createSkill({ db, workspaceId, name, type, content, scope })`: create skill
- [ ] `updateSkill({ db, skillId, updates })`: update skill fields
- [ ] `deleteSkill({ db, skillId })`: soft delete or hard delete
- [ ] `getEffectiveSkills({ db, workspaceId, projectId })`: merge workspace + project skills with overrides, filter enabled, sort by priority

## T3: API Routes

- [ ] Create `apps/api/src/routes/skill.ts`
- [ ] `GET /workspaces/:workspaceId/skills` -- list skills
- [ ] `POST /workspaces/:workspaceId/skills` -- create skill
- [ ] `PUT /skills/:id` -- update skill
- [ ] `DELETE /skills/:id` -- delete skill
- [ ] `GET /projects/:projectId/skills` -- list effective skills for project (workspace + project merged)
- [ ] Mount in main router

## T4: Testing

- [ ] Service tests: CRUD operations, effective skills merging
- [ ] API tests: routes return correct data
