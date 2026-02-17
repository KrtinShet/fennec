# E36-S04 - Fix Runtime Issues

## Goal

Fix runtime issues including untested delivery logic, unbounded memory growth in realtime, and timer leaks.

## Status

Not Started

## Timeline

Week 37 Day 4-5

## Motivation

Runtime issues cause:

- Message delivery failures (untested code paths)
- Memory leaks from unbounded Map growth
- Timer leaks from uncleaned event listeners

These are critical stability and performance issues for production systems.

## Tasks

- [ ] **T1**: Wire up daemon MessageDelivery class (replace inline logic)
- [ ] **T2**: Fix broadcast helper memory leak (add TTL/cleanup)
- [ ] **T3**: Fix idle timer leak (store and clear timers)
- [ ] **T4**: Add tests for each fix

See `tasks.md` for detailed code locations and acceptance criteria.

## Acceptance Criteria

See `acceptance.md` for complete acceptance criteria.
