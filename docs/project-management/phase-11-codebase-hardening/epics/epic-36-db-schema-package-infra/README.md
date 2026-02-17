# E36 - DB Schema & Package Infrastructure

## Overview

Fix type-schema mismatches, schema correctness issues, package configuration, and runtime issues across all packages.

## Status

Done

## Priority

MEDIUM

## Dependencies

- E34 (API fixes should land first to avoid conflicts)

## Sprint

Sprint 19

## Stories

| Story   | Title                      | Status | Days            | Owner        |
| ------- | -------------------------- | ------ | --------------- | ------------ |
| E36-S01 | Fix Type-Schema Mismatches | Done   | Week 37 Day 1-2 | schema-agent |
| E36-S02 | Fix Schema Correctness     | Done   | Week 37 Day 2-3 | schema-agent |
| E36-S03 | Fix Package Configuration  | Done   | Week 37 Day 4-5 | schema-agent |
| E36-S04 | Fix Runtime Issues         | Done   | Week 37 Day 4-5 | schema-agent |

## Success Criteria

- [x] All TypeScript type interfaces align with DB schema definitions
- [x] All timestamps use timezone-aware type
- [x] Financial amounts use arbitrary precision (`numeric` type)
- [x] Workspace member uniqueness constraint enforced
- [x] E2B is available in production builds
- [x] GitHub OAuth requests only minimal scopes
- [x] Consistent vitest version across all packages
- [ ] Daemon uses tested MessageDelivery class (deferred — blocked on E31 pipeline stabilization)
- [x] No unbounded Map growth in realtime
- [x] Timer leaks fixed in sandbox-channel
- [x] All type-check, lint, and tests pass

## Context

This epic addresses technical debt in the Fennec v2 codebase from Audit findings (Batch 3), focusing on:

1. **Type-Schema Mismatches**: Inconsistencies between TypeScript type definitions and DB schema definitions that could cause runtime errors
2. **Schema Correctness**: Missing timezone awareness on timestamps, incorrect financial types, and missing constraints
3. **Package Configuration**: Misplaced dependencies, incorrect OAuth scopes, and version inconsistencies
4. **Runtime Issues**: Untested delivery logic, unbounded Map growth, and timer leaks in realtime communication

Completing this epic ensures database integrity, type safety, and runtime stability across the platform.
