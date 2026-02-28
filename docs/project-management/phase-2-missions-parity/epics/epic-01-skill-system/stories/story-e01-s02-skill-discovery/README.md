# E01-S02 — Skill Discovery & Registry

## Overview

- Epic: [E01 — Skill System](../../README.md)
- Sprint: SPR-01
- Status: Planned

## Goal

Implement automatic skill discovery from filesystem (project `.fennec/skills/` and global `~/.fennec/skills/`) and a runtime registry that merges file-based and DB-stored skills.

## Deliverables

- Filesystem scanner for SKILL.md files in standard locations
- SkillRegistry that merges filesystem + DB skills with priority rules
- Project scan integration (discover skills during project scan)
- Skill sync (file changes reflected in registry)

## Dependencies

- [E01-S01](../story-e01-s01-skill-schema/README.md) — Need skill schema and parser

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
