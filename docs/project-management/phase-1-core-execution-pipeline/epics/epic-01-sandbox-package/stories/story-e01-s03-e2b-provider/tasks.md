# E01-S03: Tasks

## T1: Implement E2BProvider class against ISandboxProvider using `e2b` SDK

- [x] Create `packages/sandbox/src/providers/e2b.ts`
- [x] Add `e2b` SDK as dependency to `packages/sandbox/package.json`
- [x] Implement `E2BProvider` class that implements `ISandboxProvider`
- [x] Implement `createSandbox()` using `Sandbox.create()` from E2B SDK
- [x] Implement `getSandbox()` using `Sandbox.connect()` to reconnect to running sandbox
- [x] Implement `deleteSandbox()` -- shutdown sandbox VM
- [ ] Implement `listSandboxes()` using E2B API to list active sandboxes
- [x] Read `E2B_API_KEY` from environment

## T2: Implement E2BSandboxSession with VM lifecycle

- [x] Create `E2BSandboxSession` class implementing `ISandboxSession`
- [x] Implement `runCommand()` using E2B process execution API
- [x] Implement `readTextFile()` using E2B filesystem API
- [x] Implement `writeTextFile()` using E2B filesystem API
- [x] Implement `uploadFile()` and `downloadFile()` for binary transfers
- [x] Wrap E2B errors in Fennec-specific error types

## T3: Handle E2B template/image configuration

- [x] Support custom E2B template IDs via `CreateSandboxOptions.templateId`
- [x] Fall back to default Fennec template if none specified
- [x] Configure sandbox timeout (default 30 minutes)
- [x] Configure sandbox CPU and memory via options
- [ ] Document how to create and publish custom E2B templates

## T4: Implement extendLife and hibernateById

- [x] Implement `extendLife(sandboxId, durationMs)` to extend sandbox timeout
- [x] Implement `hibernateById(sandboxId)` to pause sandbox (preserves state, stops billing)
- [x] Implement `resumeById(sandboxId)` to resume a hibernated sandbox
- [x] Handle cases where sandbox has expired or been garbage-collected
- [x] Add logging for lifecycle transitions

## T5: Integration test with E2B API

- [ ] Create `packages/sandbox/src/__tests__/e2b-provider.test.ts`
- [x] Skip tests if `E2B_API_KEY` is not set (use `describe.skipIf`)
- [x] Test create -> run command -> read/write file -> shutdown flow
- [x] Test hibernate -> resume flow
- [x] Test error handling for expired/invalid sandbox IDs
- [x] Clean up all test sandboxes in `afterAll`
