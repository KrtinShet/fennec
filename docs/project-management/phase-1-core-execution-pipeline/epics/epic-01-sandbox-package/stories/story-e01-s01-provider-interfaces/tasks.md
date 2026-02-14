# E01-S01: Tasks

## T1: Create ISandboxProvider, ISandboxSession, CreateSandboxOptions interfaces

- [x] Create `packages/sandbox/package.json` with `@fennec/sandbox` name and TypeScript dependencies
- [x] Create `packages/sandbox/tsconfig.json` extending root config
- [x] Define `ISandboxProvider` interface with methods: `createSandbox()`, `getSandbox()`, `deleteSandbox()`, `listSandboxes()`
- [x] Define `ISandboxSession` interface with methods: `runCommand()`, `readTextFile()`, `writeTextFile()`, `uploadFile()`, `downloadFile()`
- [x] Define `CreateSandboxOptions` with fields: `provider`, `templateId`, `envVars`, `metadata`, `timeoutMs`
- [x] Define `SandboxInfo` type with fields: `id`, `provider`, `status`, `createdAt`, `metadata`
- [x] Define `CommandResult` type with fields: `exitCode`, `stdout`, `stderr`
- [x] Reference terragon-labs sandbox types for pattern alignment

## T2: Create SandboxProvider enum and SandboxStatus enum

- [x] Define `SandboxProvider` enum: `e2b`, `docker`, `daytona`, `mock`
- [x] Define `SandboxStatus` enum: `provisioning`, `booting`, `running`, `paused`, `hibernated`, `stopped`, `error`
- [x] Define `SandboxEvent` type for lifecycle events
- [x] Add JSDoc comments to all enums describing each state

## T3: Create provider factory in `packages/sandbox/src/provider.ts`

- [x] Implement `createProvider(type: SandboxProvider): ISandboxProvider` factory function
- [x] Add lazy imports for each provider to avoid loading unused SDKs
- [x] Throw descriptive error for unsupported provider types
- [x] Add `getDefaultProvider()` that reads from `SANDBOX_PROVIDER` env var

## T4: Export all types from `packages/sandbox/src/index.ts`

- [x] Re-export all types from `types.ts`
- [x] Re-export `createProvider` and `getDefaultProvider` from `provider.ts`
- [x] Ensure package builds with `tsc` without errors
- [x] Verify exports are accessible from other packages in the monorepo
