# E01-S01: Tasks

## T1: Create ISandboxProvider, ISandboxSession, CreateSandboxOptions interfaces

- [ ] Create `packages/sandbox/package.json` with `@fennec/sandbox` name and TypeScript dependencies
- [ ] Create `packages/sandbox/tsconfig.json` extending root config
- [ ] Define `ISandboxProvider` interface with methods: `createSandbox()`, `getSandbox()`, `deleteSandbox()`, `listSandboxes()`
- [ ] Define `ISandboxSession` interface with methods: `runCommand()`, `readTextFile()`, `writeTextFile()`, `uploadFile()`, `downloadFile()`
- [ ] Define `CreateSandboxOptions` with fields: `provider`, `templateId`, `envVars`, `metadata`, `timeoutMs`
- [ ] Define `SandboxInfo` type with fields: `id`, `provider`, `status`, `createdAt`, `metadata`
- [ ] Define `CommandResult` type with fields: `exitCode`, `stdout`, `stderr`
- [ ] Reference terragon-labs sandbox types for pattern alignment

## T2: Create SandboxProvider enum and SandboxStatus enum

- [ ] Define `SandboxProvider` enum: `e2b`, `docker`, `daytona`, `mock`
- [ ] Define `SandboxStatus` enum: `provisioning`, `booting`, `running`, `paused`, `hibernated`, `stopped`, `error`
- [ ] Define `SandboxEvent` type for lifecycle events
- [ ] Add JSDoc comments to all enums describing each state

## T3: Create provider factory in `packages/sandbox/src/provider.ts`

- [ ] Implement `createProvider(type: SandboxProvider): ISandboxProvider` factory function
- [ ] Add lazy imports for each provider to avoid loading unused SDKs
- [ ] Throw descriptive error for unsupported provider types
- [ ] Add `getDefaultProvider()` that reads from `SANDBOX_PROVIDER` env var

## T4: Export all types from `packages/sandbox/src/index.ts`

- [ ] Re-export all types from `types.ts`
- [ ] Re-export `createProvider` and `getDefaultProvider` from `provider.ts`
- [ ] Ensure package builds with `tsc` without errors
- [ ] Verify exports are accessible from other packages in the monorepo
