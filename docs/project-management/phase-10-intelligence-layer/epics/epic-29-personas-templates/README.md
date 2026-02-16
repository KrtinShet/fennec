# E29: Agent Personas & Workspace Templates

## Overview

Add workspace-level agent personas (custom system prompts, model overrides, skill assignments) and workspace templates that seed new workspaces with pre-configured projects, skills, personas, and flows.

## Priority

MEDIUM — Builds on skills system; high user value for customization.

## Dependencies

- E26 (Skills & Knowledge) — personas reference skills
- E28-S01 (Settings Persistence) — persona config stored in backend

## Stories

| ID      | Story                                                                  | Estimate       | Status      |
| ------- | ---------------------------------------------------------------------- | -------------- | ----------- |
| E29-S01 | [Agent Personas](./stories/E29-S01-agent-personas/README.md)           | Week 9 Day 2-4 | Not Started |
| E29-S02 | [Workspace Templates](./stories/E29-S02-workspace-templates/README.md) | Week 9 Day 4-5 | Not Started |

## Sprint Coverage

- SPR-16 (Personas, Templates & Launch): E29-S01, E29-S02

## Technical Notes

- `AIPersona` type exists in frontend flow types (pr_reviewer, bug_analyst, sprint_analyst, general) but is frontend-only
- No `agent_persona` table exists in the database
- Personas compose with skills: base prompt + persona prompt + workspace skills + project skills
- Workspace templates would seed: skills, flows, personas, project structure, default settings
- Templates are stored as JSONB config and applied during workspace creation
