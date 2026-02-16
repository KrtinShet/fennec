# E24-S02: Dynamic System Prompt Pipeline

## Overview

- Epic: [E24 - Context Compiler & Intelligence Loop](../../README.md)
- Sprint: SPR-12
- Planned window: Week 1 Day 3-5
- Status: Not Started

## Goal

Add a `systemPrompt` field to the daemon message protocol and update all 5 agent adapters to use the dynamic prompt from the context compiler instead of their hardcoded system prompts.

## Deliverables

- `systemPrompt` field added to `DaemonMessageClaudeSchema` in daemon shared types
- `systemPrompt` field added to `AgentSpawnOptions` in adapter types
- All 5 adapters (Claude, Gemini, Codex, Amp, OpenCode) updated to use the dynamic prompt
- Daemon core updated to pass `systemPrompt` through to adapter `buildCommand()`
- Fallback to a sensible default prompt if `systemPrompt` is not provided (backward compatibility)

## Dependencies

- E24-S01 (Context Compiler Service) — provides the compiled system prompt

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
