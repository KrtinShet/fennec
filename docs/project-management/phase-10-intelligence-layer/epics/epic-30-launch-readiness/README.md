# E30: Launch Readiness

## Overview

Comprehensive E2E testing of all Phase 10 features and a polished onboarding experience for grand launch. Ensure every critical user journey works end-to-end, from workspace creation to thread intelligence to harness launch.

## Priority

HIGH — Blocking for grand launch; ensures quality and user experience.

## Dependencies

- All Phase 10 epics (E24-E29)

## Stories

| ID      | Story                                                                     | Estimate        | Status      |
| ------- | ------------------------------------------------------------------------- | --------------- | ----------- |
| E30-S01 | [E2E Testing Suite](./stories/E30-S01-e2e-testing/README.md)              | Week 10 Day 1-3 | Not Started |
| E30-S02 | [Onboarding & Documentation](./stories/E30-S02-onboarding-docs/README.md) | Week 10 Day 3-5 | Not Started |

## Sprint Coverage

- SPR-16 (Personas, Templates & Launch): E30-S01, E30-S02

## Technical Notes

- Existing E2E infrastructure: Playwright in `e2e/` directory
- Agent execution is async — E2E tests need polling with generous timeouts
- Mock agent execution for deterministic tests, real execution for smoke tests
- Onboarding wizard should guide: workspace name → template selection → first thread → first mission
