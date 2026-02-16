# E26-S01: Skills Schema & CRUD API

## Description

Create the database schema and API for workspace-level skills (reusable instructions that agents follow). Skills are defined per workspace with optional project-level overrides. The API provides full CRUD operations and a merged "effective skills" endpoint that combines workspace and project skills with priority ordering.

## Sprint

SPR-14 (Week 5 Day 1-3)

## Dependencies

- E03 (API Execution Services) -- existing API infrastructure

## Deliverables

- `workspace_skill` and `project_skill` database tables
- Skill service with CRUD + effective skills merging
- REST API routes for skill management
- Service and API tests

## Files Modified/Created

- `packages/db/src/schema/skill.ts` (new)
- `apps/api/src/services/skill.ts` (new)
- `apps/api/src/routes/skill.ts` (new)
- `apps/api/src/routes/index.ts` (modified -- mount skill routes)
