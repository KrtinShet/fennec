# E01-S03 — Skill Injection into Agent Context

## Overview

- Epic: [E01 — Skill System](../../README.md)
- Sprint: SPR-02
- Status: Planned

## Goal

Integrate skills into the agent context building pipeline so relevant skills are automatically injected into agent system prompts based on task content.

## Deliverables

- ContextBuilder integration with SkillRegistry
- Auto-invocation logic (match skills to task, inject into prompt)
- Skill invocation tracking (record which skills were used)
- Composed skill chains (multiple skills applied in sequence)

## Dependencies

- [E01-S01](../story-e01-s01-skill-schema/README.md) — Schema
- [E01-S02](../story-e01-s02-skill-discovery/README.md) — Registry

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
