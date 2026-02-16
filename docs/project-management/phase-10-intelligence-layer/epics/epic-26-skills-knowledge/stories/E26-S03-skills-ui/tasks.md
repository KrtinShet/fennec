# E26-S03: Tasks

## T1: Skills API Hooks

- [x] Create `apps/web/src/api/skill.ts`
- [x] `useGetSkills(workspaceId)` -- list skills
- [x] `useCreateSkill()` -- create mutation
- [x] `useUpdateSkill()` -- update mutation
- [x] `useDeleteSkill()` -- delete mutation
- [x] Follow existing hook patterns (useMemo, loading/error states)

## T2: Skills Settings Tab

- [x] Add "Skills" tab to `apps/web/src/app/(dashboard)/settings/page.tsx`
- [x] List existing skills with name, type badge, scope, enabled toggle
- [x] Drag-to-reorder for priority (or up/down arrows)
- [x] Delete button with confirmation

## T3: Skill Editor

- [x] Create/edit dialog with: name, type selector (instruction/rule/template), scope selector (workspace/project), content textarea (markdown-enabled)
- [x] Preview mode: show how the skill will appear in agent context
- [x] Character count / token estimate

## T4: Skill Templates

- [x] Provide 5-10 starter skill templates users can add with one click
- [x] Examples: "Follow semantic commit messages", "Use TypeScript strict mode", "Always write tests first", "API response format convention", "Error handling pattern"

## T5: Testing

- [x] Test: CRUD operations from UI
- [x] Test: skill ordering persists
