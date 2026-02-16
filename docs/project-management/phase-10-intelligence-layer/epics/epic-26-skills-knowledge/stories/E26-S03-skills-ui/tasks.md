# E26-S03: Tasks

## T1: Skills API Hooks

- [ ] Create `apps/web/src/api/skill.ts`
- [ ] `useGetSkills(workspaceId)` -- list skills
- [ ] `useCreateSkill()` -- create mutation
- [ ] `useUpdateSkill()` -- update mutation
- [ ] `useDeleteSkill()` -- delete mutation
- [ ] Follow existing hook patterns (useMemo, loading/error states)

## T2: Skills Settings Tab

- [ ] Add "Skills" tab to `apps/web/src/app/(dashboard)/settings/page.tsx`
- [ ] List existing skills with name, type badge, scope, enabled toggle
- [ ] Drag-to-reorder for priority (or up/down arrows)
- [ ] Delete button with confirmation

## T3: Skill Editor

- [ ] Create/edit dialog with: name, type selector (instruction/rule/template), scope selector (workspace/project), content textarea (markdown-enabled)
- [ ] Preview mode: show how the skill will appear in agent context
- [ ] Character count / token estimate

## T4: Skill Templates

- [ ] Provide 5-10 starter skill templates users can add with one click
- [ ] Examples: "Follow semantic commit messages", "Use TypeScript strict mode", "Always write tests first", "API response format convention", "Error handling pattern"

## T5: Testing

- [ ] Test: CRUD operations from UI
- [ ] Test: skill ordering persists
