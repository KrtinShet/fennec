# E11-S03: Acceptance Criteria

## Outcome-Based Criteria

### AC1: ORPC contract provides end-to-end type safety

- [ ] Changing a contract response type causes a TypeScript compile error in the CLI
- [ ] Changing a contract input type causes a TypeScript compile error in the CLI
- [ ] `pnpm typecheck` validates contract consistency across CLI and API

### AC2: CLI communicates via typed contract

- [ ] All CLI commands use the ORPC client instead of raw HTTP calls
- [ ] Request payloads are validated against Zod schemas before sending
- [ ] Response payloads are validated and typed on receipt

### AC3: API implements contract server-side

- [ ] CLI-specific API route at `/api/cli/*` handles all contract procedures
- [ ] Route handler validates inputs against the same Zod schemas
- [ ] Auth middleware supports both API key and OAuth token authentication

### AC4: Contract package is standalone and importable

- [ ] `@fennec/cli-api-contract` is importable from both `apps/cli` and `apps/api`
- [ ] Package builds independently with `tsc`
- [ ] No circular dependencies between contract, CLI, and API packages
