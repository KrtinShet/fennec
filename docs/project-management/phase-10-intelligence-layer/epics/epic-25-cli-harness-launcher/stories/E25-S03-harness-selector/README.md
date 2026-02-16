# E25-S03: Harness Selector Alignment

## Overview

- Epic: [E25 - CLI Harness Launcher](../../README.md)
- Sprint: SPR-13
- Planned window: Week 4 Day 4-5
- Status: Not Started

## Goal

Align the web UI harness selector with all 5 supported harnesses, fix the `claude_code` → `claude` naming mismatch, and ensure consistent harness IDs across web, API, DB, and daemon.

## Deliverables

- All 5 harnesses in the web AgentHarnessSelector
- Consistent naming: `claude` everywhere (not `claude_code`)
- Shared harness types consumed by web and API
- Default harness persisted to backend (from settings persistence in E28-S01)

## Dependencies

- [E25-S01](../E25-S01-harness-detection/README.md) — shared harness types
- [E28-S01](../../epic-28-flow-engine-integrations/stories/E28-S01-settings-persistence/README.md) — backend settings for default harness

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
