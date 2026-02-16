# E29-S01: Agent Personas

## Overview

- Epic: [E29 - Agent Personas & Workspace Templates](../../README.md)
- Sprint: SPR-16
- Planned window: Week 9 Day 2-4
- Status: Not Started

## Goal

Allow workspaces to define custom agent personas with specialized system prompts, model preferences, and skill assignments. Personas inject into the agent context alongside skills for specialized agent behavior.

## Deliverables

- `agent_persona` database table
- Persona CRUD API
- Persona injection into agent system prompt (compose with skills)
- Persona management UI in workspace settings
- Persona selection when creating threads or tasks

## Dependencies

- [E26-S01](../../epic-26-skills-knowledge/stories/E26-S01-skills-schema-api/README.md) — skills system for persona skill assignments
- [E26-S02](../../epic-26-skills-knowledge/stories/E26-S02-skills-injection/README.md) — skills injection pipeline for persona composition

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
