# E30-S02 Task Breakdown

## T1: Onboarding Wizard

- [ ] Modify the existing `user_onboarding` table/flow to add Phase 10 steps
- [ ] Step 1: Workspace name and description
- [ ] Step 2: Select template (Solo Developer, Team Project, Open Source, or blank)
- [ ] Step 3: Create first project (name, link repository)
- [ ] Step 4: Start first thread with a guided mission prompt
- [ ] Step 5: Brief tour of skills, personas, and harness selection
- [ ] Add skip options for each step
- [ ] Track progress via `user_onboarding` table

## T2: Onboarding UI

- [ ] Create `apps/web/src/components/onboarding/onboarding-wizard.tsx` (or extend existing)
- [ ] Multi-step form with progress indicator
- [ ] Template preview cards in step 2
- [ ] Animated transitions between steps
- [ ] Completion celebration screen with "Explore Dashboard" CTA

## T3: Feature Documentation

- [ ] Document intelligence loop (mission → proposals → approval → execution → review → cascade)
- [ ] Document `fennec launch` CLI command with all options
- [ ] Document skills system (types, scoping, injection)
- [ ] Document personas (creation, assignment, composition)
- [ ] Document workspace templates
- [ ] Document flow engine capabilities (node types, triggers, approvals)
- [ ] Document Slack integration setup
- [ ] Document MCP server integration

## T4: CLI Quickstart Guide

- [ ] Write a quickstart guide for CLI users: install → auth → workspace → launch → sync
- [ ] Include example workflows for common use cases
- [ ] Add `--help` documentation for all new CLI commands (harness, launch)

## T5: Testing

- [ ] E2E test: complete onboarding wizard from start to finish
- [ ] Test: skip steps work correctly
- [ ] Test: template selection in onboarding creates workspace with seeded content

---

Total Estimate: 2.5 days
