# E01-S01 — Skill Schema & Storage

## Overview

- Epic: [E01 — Skill System](../../README.md)
- Sprint: SPR-01
- Status: Planned

## Goal

Define the skill file format (SKILL.md with YAML frontmatter), DB schema for skill metadata, and storage locations (project-level + global).

## Deliverables

- Skill file format specification (YAML frontmatter + markdown body)
- `skills` table in DB schema (packages/db)
- Skill TypeScript types (in a new `packages/skills/` package or `apps/daemon/src/services/`)
- CRUD API routes for skills
- MCP tool access via `fennec_execute`

## Dependencies

- None

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
