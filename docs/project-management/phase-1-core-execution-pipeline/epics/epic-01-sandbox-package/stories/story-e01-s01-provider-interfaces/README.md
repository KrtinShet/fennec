# E01-S01: Sandbox Provider Interfaces & Types

## Description

Define the core TypeScript interfaces and types that all sandbox providers must implement. This establishes the contract for sandbox creation, session management, and file/command operations. Lifted and adapted from the terragon-labs reference codebase.

## Sprint

SPR-01 (Week 1 Day 1-2)

## Dependencies

None.

## Deliverables

- `packages/sandbox/src/types.ts` with all provider interfaces and enums
- `packages/sandbox/src/provider.ts` with provider factory function
- `packages/sandbox/src/index.ts` with public exports

## Files Modified/Created

- `packages/sandbox/package.json`
- `packages/sandbox/tsconfig.json`
- `packages/sandbox/src/types.ts`
- `packages/sandbox/src/provider.ts`
- `packages/sandbox/src/index.ts`
