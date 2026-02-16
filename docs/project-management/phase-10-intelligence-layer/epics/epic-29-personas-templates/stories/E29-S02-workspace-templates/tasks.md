# E29-S02 Task Breakdown

## T1: Database Schema

- [x] Create `workspace_template` table in `packages/db/src/schema/workspace-template.ts`: id, name, description, category (solo | team | open_source | saas | devops | custom), icon, accentColor, defaultSkills (JSONB), defaultFlows (JSONB), defaultPersonas (JSONB), agentConfig (JSONB), createdAt
- [x] Export from `@fennec/db`, run `pnpm db:push`

## T2: Template Seeding

- [x] Create seed data for 3 built-in templates:
  - **Solo Developer**: Default Claude model, code style skill, PR review flow, "Code Assistant" persona
  - **Team Project**: Multi-model support, code review + CI monitor flows, "Senior Reviewer" + "QA Analyst" personas, team notification skills
  - **Open Source**: Community-friendly skills (contribution guidelines, issue triage), PR review flow, "Maintainer" persona
- [x] Add seed migration or startup function to populate templates

## T3: Template Application Service

- [x] Create `apps/api/src/services/workspace-template.ts`
- [x] `listTemplates({ db })`: list all available templates
- [x] `applyTemplate({ db, workspaceId, templateId })`: creates skills, flows, personas, and settings from template config
- [x] Wire into workspace creation flow: `POST /workspaces` accepts optional `templateId`
- [x] Template application is idempotent (can be re-applied without duplicating)

## T4: Template Selection UI

- [x] Add template selection step to workspace creation flow
- [x] Show template cards with name, description, icon, and included items (skills count, flows count, personas count)
- [x] Allow "Start from scratch" option (no template)
- [x] Preview template contents before applying

## T5: Testing

- [x] Test template seeding populates correctly
- [x] Test template application creates expected skills, flows, personas
- [x] Test workspace creation with template end-to-end

---

Total Estimate: 2 days
