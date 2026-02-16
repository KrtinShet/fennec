# E30-S02 Task Breakdown

## T1: Onboarding Wizard

- [x] Modify the existing `user_onboarding` table/flow to add Phase 10 steps
- [x] Step 1: Workspace name and description
- [x] Step 2: Select template (Solo Developer, Team Project, Open Source, or blank)
- [x] Step 3: Create first project (name, link repository)
- [x] Step 4: Start first thread with a guided mission prompt
- [x] Step 5: Brief tour of skills, personas, and harness selection
- [x] Add skip options for each step
- [x] Track progress via `user_onboarding` table

## T2: Onboarding UI

- [x] Create `apps/web/src/components/onboarding/onboarding-wizard.tsx` (or extend existing)
- [x] Multi-step form with progress indicator
- [x] Template preview cards in step 2
- [x] Animated transitions between steps
- [x] Completion celebration screen with "Explore Dashboard" CTA

## T3: Feature Documentation

- [x] Document intelligence loop (mission → proposals → approval → execution → review → cascade)
- [x] Document `fennec launch` CLI command with all options
- [x] Document skills system (types, scoping, injection)
- [x] Document personas (creation, assignment, composition)
- [x] Document workspace templates
- [x] Document flow engine capabilities (node types, triggers, approvals)
- [x] Document Slack integration setup
- [x] Document MCP server integration

## T4: CLI Quickstart Guide

- [x] Write a quickstart guide for CLI users: install → auth → workspace → launch → sync
- [x] Include example workflows for common use cases
- [x] Add `--help` documentation for all new CLI commands (harness, launch)

## T5: Testing

- [x] E2E test: complete onboarding wizard from start to finish
- [x] Test: skip steps work correctly
- [x] Test: template selection in onboarding creates workspace with seeded content

---

Total Estimate: 2.5 days
