# E36-S03 - Fix Package Configuration

## Goal

Fix dependency and configuration issues across packages to ensure production-ready deployments.

## Status

Done

## Timeline

Week 37 Day 4-5

## Motivation

Package configuration issues lead to:

- Missing runtime dependencies in production builds
- Overly permissive security scopes
- Inconsistent build environments across the team

## Tasks

- [x] **T1**: Moved E2B dependency from devDependencies to dependencies
- [x] **T2**: Fixed GitHub OAuth scope (removed `repo` scope)
- [x] **T3**: Standardized vitest version to ^4.0.18 across all packages
- [ ] **T4**: Run `pnpm install` (deferred — lockfile update requires explicit approval)

See `tasks.md` for detailed file locations and acceptance criteria.

## Acceptance Criteria

See `acceptance.md` for complete acceptance criteria.
