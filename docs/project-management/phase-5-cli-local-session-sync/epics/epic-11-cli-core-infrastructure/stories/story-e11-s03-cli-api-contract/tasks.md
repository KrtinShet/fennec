# E11-S03: Tasks

## T1: Create ORPC contract at `packages/cli-api-contract/src/index.ts`

- [x] Create `packages/cli-api-contract/package.json` with `@fennec/cli-api-contract` name
- [x] Create `packages/cli-api-contract/tsconfig.json` extending root config
- [x] Set up ORPC contract structure following terragon-labs patterns
- [x] Export contract from `src/index.ts`
- [x] Ensure package builds cleanly with `tsc`

## T2: Define thread, task, auth, session contracts with input/output types

- [x] Define auth contract: `login`, `status`, `session` procedures
- [x] Define thread contract: `create`, `list`, `show`, `getMessages` procedures
- [x] Define task contract: `list`, `show` procedures
- [x] Define session contract: `pull`, `push`, `lock`, `unlock`, `status`, `sync` procedures
- [x] Define dashboard contract: `overview` procedure
- [x] Use Zod schemas for all input/output validation
- [x] Add proper TypeScript types for all request/response shapes

## T3: Create CLI-specific API route at `apps/api/src/routes/cli.ts`

- [x] Create route handler that implements the ORPC contract server-side
- [x] Wire to existing service layer (thread, task, auth services)
- [x] Add CLI-specific auth middleware (API key + OAuth token support)
- [x] Register routes in the API server's main router
- [x] Add rate limiting appropriate for CLI usage patterns

## T4: Wire CLI commands to use ORPC contract

- [x] Update `apps/cli/src/lib/client.ts` to create typed ORPC client
- [x] Refactor thread commands to use contract client instead of raw HTTP
- [x] Refactor task commands to use contract client
- [x] Refactor status command to use contract client
- [x] Verify type safety: changing contract types produces compile errors in CLI
