# E11-S03: CLI API Contract

## Description

Create a typed ORPC contract between the CLI and the API server. This provides end-to-end type safety for all CLI-to-API communication, ensuring that request/response shapes are validated at compile time. Pattern lifted from the terragon-labs reference codebase.

## Sprint

SPR-05 (Week 9 Day 4-5)

## Dependencies

E11-S01 (API client), E11-S02 (commands that consume the contract).

## Deliverables

- `packages/cli-api-contract/src/index.ts` with typed contract definitions
- `apps/api/src/routes/cli.ts` with CLI-specific API routes
- CLI commands wired to use ORPC contract

## Files Modified/Created

- `packages/cli-api-contract/package.json`
- `packages/cli-api-contract/tsconfig.json`
- `packages/cli-api-contract/src/index.ts`
- `apps/api/src/routes/cli.ts`
- `apps/cli/src/lib/client.ts` (updated to use contract)
