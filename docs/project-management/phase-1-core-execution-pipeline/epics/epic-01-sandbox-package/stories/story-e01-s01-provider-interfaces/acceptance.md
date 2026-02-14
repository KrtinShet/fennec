# E01-S01: Acceptance Criteria

## Outcome-Based Criteria

### AC1: TypeScript interfaces compile without errors

- [ ] `pnpm typecheck` passes with zero errors in `packages/sandbox`
- [ ] All interface methods have proper TypeScript signatures with input/output types
- [ ] No use of `any` type -- all types are fully specified

### AC2: Provider factory returns correct provider by type

- [ ] `createProvider("docker")` returns a `DockerProvider` instance (or placeholder)
- [ ] `createProvider("e2b")` returns an `E2BProvider` instance (or placeholder)
- [ ] `createProvider("mock")` returns a `MockProvider` instance (or placeholder)
- [ ] `createProvider("invalid")` throws a descriptive error

### AC3: Package is importable from other workspace packages

- [ ] `import { ISandboxProvider, SandboxProvider } from "@fennec/sandbox"` resolves correctly
- [ ] Package is listed in `pnpm-workspace.yaml` and discoverable

### AC4: Types align with terragon-labs patterns

- [ ] Interface shape is compatible with terragon-labs sandbox abstraction
- [ ] Session methods cover file I/O and command execution
