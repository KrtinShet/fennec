# E25-S01: Harness Detection & Registry

## Overview

- Epic: [E25 - CLI Harness Launcher](../../README.md)
- Sprint: SPR-12
- Planned window: Week 2 Day 1-3
- Status: Not Started

## Goal

Create a shared harness registry and detection utility that identifies which AI coding harnesses are installed locally, with their versions and configuration status.

## Deliverables

- Shared harness metadata type in `packages/types/`
- Harness detection utility that scans PATH and config directories
- `fennec harness list` CLI command showing installed harnesses
- Harness registry consumable by both CLI and daemon

## Dependencies

- None

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
