# E26-S01: Tasks

## T1: Database Schema

- [x] Create `workspace_skill` table in `packages/db/src/schema/skill.ts`: id, workspaceId, name, description, type (instruction | rule | template), content (text), scope (workspace | project | agent_type), enabled (boolean), priority (integer), createdAt, updatedAt
- [x] Create `project_skill` table: id, projectId, workspaceSkillId (nullable FK), name, contentOverride (nullable), enabled, createdAt, updatedAt
- [x] Add indexes on workspaceId, projectId
- [x] Export from `@fennec/db`
- [x] Run `pnpm db:push` to push schema

## T2: API Service

- [x] Create `apps/api/src/services/skill.ts`
- [x] `listSkills({ db, workspaceId })`: list all workspace skills
- [x] `createSkill({ db, workspaceId, name, type, content, scope })`: create skill
- [x] `updateSkill({ db, skillId, updates })`: update skill fields
- [x] `deleteSkill({ db, skillId })`: soft delete or hard delete
- [x] `getEffectiveSkills({ db, workspaceId, projectId })`: merge workspace + project skills with overrides, filter enabled, sort by priority

## T3: API Routes

- [x] Create `apps/api/src/routes/skill.ts`
- [x] `GET /workspaces/:workspaceId/skills` -- list skills
- [x] `POST /workspaces/:workspaceId/skills` -- create skill
- [x] `PUT /skills/:id` -- update skill
- [x] `DELETE /skills/:id` -- delete skill
- [x] `GET /projects/:projectId/skills` -- list effective skills for project (workspace + project merged)
- [x] Mount in main router

## T4: Testing

- [x] Service tests: CRUD operations, effective skills merging
- [x] API tests: routes return correct data
