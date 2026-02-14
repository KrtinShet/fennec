# E11-S03: Tasks

## T1: Create ORPC contract at `packages/cli-api-contract/src/index.ts`

- [ ] Create `packages/cli-api-contract/package.json` with `@fennec/cli-api-contract` name
- [ ] Create `packages/cli-api-contract/tsconfig.json` extending root config
- [ ] Set up ORPC contract structure following terragon-labs patterns
- [ ] Export contract from `src/index.ts`
- [ ] Ensure package builds cleanly with `tsc`

## T2: Define thread, task, auth, session contracts with input/output types

- [ ] Define auth contract: `login`, `status`, `session` procedures
- [ ] Define thread contract: `create`, `list`, `show`, `getMessages` procedures
- [ ] Define task contract: `list`, `show` procedures
- [ ] Define session contract: `pull`, `push`, `lock`, `unlock`, `status`, `sync` procedures
- [ ] Define dashboard contract: `overview` procedure
- [ ] Use Zod schemas for all input/output validation
- [ ] Add proper TypeScript types for all request/response shapes

## T3: Create CLI-specific API route at `apps/api/src/routes/cli.ts`

- [ ] Create route handler that implements the ORPC contract server-side
- [ ] Wire to existing service layer (thread, task, auth services)
- [ ] Add CLI-specific auth middleware (API key + OAuth token support)
- [ ] Register routes in the API server's main router
- [ ] Add rate limiting appropriate for CLI usage patterns

## T4: Wire CLI commands to use ORPC contract

- [ ] Update `apps/cli/src/lib/client.ts` to create typed ORPC client
- [ ] Refactor thread commands to use contract client instead of raw HTTP
- [ ] Refactor task commands to use contract client
- [ ] Refactor status command to use contract client
- [ ] Verify type safety: changing contract types produces compile errors in CLI
