# E29-S02 Task Breakdown

## T1: Database Schema

- [ ] Create `workspace_template` table in `packages/db/src/schema/workspace-template.ts`: id, name, description, category (solo | team | open_source | saas | devops | custom), icon, accentColor, defaultSkills (JSONB), defaultFlows (JSONB), defaultPersonas (JSONB), agentConfig (JSONB), createdAt
- [ ] Export from `@fennec/db`, run `pnpm db:push`

## T2: Template Seeding

- [ ] Create seed data for 3 built-in templates:
  - **Solo Developer**: Default Claude model, code style skill, PR review flow, "Code Assistant" persona
  - **Team Project**: Multi-model support, code review + CI monitor flows, "Senior Reviewer" + "QA Analyst" personas, team notification skills
  - **Open Source**: Community-friendly skills (contribution guidelines, issue triage), PR review flow, "Maintainer" persona
- [ ] Add seed migration or startup function to populate templates

## T3: Template Application Service

- [ ] Create `apps/api/src/services/workspace-template.ts`
- [ ] `listTemplates({ db })`: list all available templates
- [ ] `applyTemplate({ db, workspaceId, templateId })`: creates skills, flows, personas, and settings from template config
- [ ] Wire into workspace creation flow: `POST /workspaces` accepts optional `templateId`
- [ ] Template application is idempotent (can be re-applied without duplicating)

## T4: Template Selection UI

- [ ] Add template selection step to workspace creation flow
- [ ] Show template cards with name, description, icon, and included items (skills count, flows count, personas count)
- [ ] Allow "Start from scratch" option (no template)
- [ ] Preview template contents before applying

## T5: Testing

- [ ] Test template seeding populates correctly
- [ ] Test template application creates expected skills, flows, personas
- [ ] Test workspace creation with template end-to-end

---

Total Estimate: 2 days
