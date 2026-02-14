# E01-S03: E2B Provider (Production)

## Description

Implement the E2B sandbox provider for production use. E2B provides cloud-hosted virtual machines with fast boot times, hibernation support, and file system persistence. This provider uses the `e2b` SDK to manage VM lifecycle including create, hibernate, resume, and shutdown.

## Sprint

SPR-01 (Week 1 Day 3-5)

## Dependencies

- E01-S01 (interfaces must be defined)

## Deliverables

- `packages/sandbox/src/providers/e2b.ts` -- E2BProvider and E2BSandboxSession classes
- Integration test (requires `E2B_API_KEY`)

## Files Modified/Created

- `packages/sandbox/src/providers/e2b.ts`
- `packages/sandbox/src/__tests__/e2b-provider.test.ts`
- `.env.example` (add E2B_API_KEY)
