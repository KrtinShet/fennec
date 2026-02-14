# E02-S02: Claude Code Agent Adapter

## Description

Build the adapter that spawns the Claude Code CLI as a subprocess, captures its streaming JSON output, and converts it into structured `ClaudeMessage` events. This includes command construction with `--resume` and `--output-format stream-json`, session ID capture, and idle watchdog monitoring.

## Sprint

SPR-01, SPR-02 (Week 2 Day 3-4)

## Dependencies

- E02-S01 (daemon core must exist)

## Deliverables

- `packages/daemon/src/claude.ts` -- Claude Code agent adapter

## Files Modified/Created

- `packages/daemon/src/claude.ts`
- `packages/daemon/src/daemon.ts` (updated to use adapter)
