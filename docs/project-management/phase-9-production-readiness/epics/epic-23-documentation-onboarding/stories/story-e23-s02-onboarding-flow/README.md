# E23-S02: Onboarding Flow

## Description

Build a guided onboarding wizard in the web app for first-time users. The wizard walks users through workspace creation, GitHub connection, project setup, and creating their first thread. Every step can be skipped or dismissed.

## Sprint

SPR-11 (Week 21 Day 3-5)

## Dependencies

- E23-S01 (User Documentation) -- documentation content informs wizard copy
- GitHub integration (Phase 3) -- GitHub App install step
- Thread execution (Phase 1-2) -- first thread creation step

## Deliverables

- Multi-step onboarding wizard component
- Onboarding state persistence per user
- Skip/dismiss functionality at every step
- Workspace fully configured after wizard completion

## Files Modified/Created

- `apps/web/src/components/onboarding/onboarding-wizard.tsx`
- `apps/web/src/components/onboarding/steps/create-workspace.tsx`
- `apps/web/src/components/onboarding/steps/connect-github.tsx`
- `apps/web/src/components/onboarding/steps/create-project.tsx`
- `apps/web/src/components/onboarding/steps/create-thread.tsx`
- `apps/web/src/api/onboarding.ts` (TanStack Query hooks)
- `apps/api/src/routes/onboarding.ts`
- `packages/db/src/schema/onboarding.ts` (onboarding state table)
