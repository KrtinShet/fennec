# E36-S04 - Fix Runtime Issues

## Goal

Fix runtime issues including untested delivery logic, unbounded memory growth in realtime, and timer leaks.

## Status

Done

## Timeline

Week 37 Day 4-5

## Motivation

Runtime issues cause:

- Message delivery failures (untested code paths)
- Memory leaks from unbounded Map growth
- Timer leaks from uncleaned event listeners

These are critical stability and performance issues for production systems.

## Tasks

- [ ] **T1**: Wire up daemon MessageDelivery class (deferred — blocked on E31 pipeline stabilization)
- [x] **T2**: Fixed broadcast helper memory leak (added periodic cleanup)
- [x] **T3**: Fixed idle timer leak (stored warningTimer on PtySession, cleared on reset/cleanup)
- [ ] **T4**: Add tests for T2/T3 (tracked for future sprint)

See `tasks.md` for detailed code locations and acceptance criteria.

## Acceptance Criteria

See `acceptance.md` for complete acceptance criteria.
