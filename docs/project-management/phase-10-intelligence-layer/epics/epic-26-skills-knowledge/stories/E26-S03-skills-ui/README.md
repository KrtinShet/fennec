# E26-S03: Skills Management UI

## Description

Build a settings UI tab for managing workspace skills with full CRUD operations. Users can create, edit, delete, reorder, and toggle skills. Includes a skill editor with markdown-enabled content textarea and a set of starter skill templates for quick onboarding.

## Sprint

SPR-14 (Week 6 Day 1-3)

## Dependencies

- E26-S01 (Skills Schema & CRUD API) -- API endpoints must exist

## Deliverables

- TanStack Query hooks for skills CRUD
- Skills tab in workspace settings
- Skill editor dialog (create/edit)
- Skill templates for one-click adoption
- Priority reordering UI

## Files Modified/Created

- `apps/web/src/api/skill.ts` (new)
- `apps/web/src/app/(dashboard)/settings/page.tsx` (modified -- add Skills tab)
- `apps/web/src/components/settings/skills-tab.tsx` (new)
- `apps/web/src/components/settings/skill-editor.tsx` (new)
- `apps/web/src/components/settings/skill-templates.tsx` (new)
