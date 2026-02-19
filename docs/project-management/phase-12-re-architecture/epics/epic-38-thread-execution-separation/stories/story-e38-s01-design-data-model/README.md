# E38-S01 - Design Conversation & Execution Context Data Model

## Overview

- Epic: [E38 - Thread & Execution Context Separation](../../README.md)
- Sprint: Sprint 20
- Planned window: Week 40 Day 1-2
- Status: Not Started

## Goal

Define the new schema that separates the existing `thread` table into `conversation` (UI layer) and `execution_context` (infrastructure layer), with a `conversation_execution` junction table for linking them. Produce a complete migration plan and all type definitions before any code changes.

## Deliverables

- Drizzle schema files: `conversation.ts`, `execution_context.ts`, `conversation_execution.ts` in `packages/db/src/schema/`
- Shared type definitions added to `packages/types/src/`
- Annotated ER diagram (markdown) showing old → new entity relationships
- Written migration strategy document covering rollout order and rollback plan

## Dependencies

- None — first story in E38

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
