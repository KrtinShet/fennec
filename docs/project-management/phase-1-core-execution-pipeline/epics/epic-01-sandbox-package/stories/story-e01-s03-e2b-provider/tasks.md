# E01-S03: Tasks

## T1: Implement E2BProvider class against ISandboxProvider using `e2b` SDK

- [ ] Create `packages/sandbox/src/providers/e2b.ts`
- [ ] Add `e2b` SDK as dependency to `packages/sandbox/package.json`
- [ ] Implement `E2BProvider` class that implements `ISandboxProvider`
- [ ] Implement `createSandbox()` using `Sandbox.create()` from E2B SDK
- [ ] Implement `getSandbox()` using `Sandbox.connect()` to reconnect to running sandbox
- [ ] Implement `deleteSandbox()` -- shutdown sandbox VM
- [ ] Implement `listSandboxes()` using E2B API to list active sandboxes
- [ ] Read `E2B_API_KEY` from environment

## T2: Implement E2BSandboxSession with VM lifecycle

- [ ] Create `E2BSandboxSession` class implementing `ISandboxSession`
- [ ] Implement `runCommand()` using E2B process execution API
- [ ] Implement `readTextFile()` using E2B filesystem API
- [ ] Implement `writeTextFile()` using E2B filesystem API
- [ ] Implement `uploadFile()` and `downloadFile()` for binary transfers
- [ ] Wrap E2B errors in Fennec-specific error types

## T3: Handle E2B template/image configuration

- [ ] Support custom E2B template IDs via `CreateSandboxOptions.templateId`
- [ ] Fall back to default Fennec template if none specified
- [ ] Configure sandbox timeout (default 30 minutes)
- [ ] Configure sandbox CPU and memory via options
- [ ] Document how to create and publish custom E2B templates

## T4: Implement extendLife and hibernateById

- [ ] Implement `extendLife(sandboxId, durationMs)` to extend sandbox timeout
- [ ] Implement `hibernateById(sandboxId)` to pause sandbox (preserves state, stops billing)
- [ ] Implement `resumeById(sandboxId)` to resume a hibernated sandbox
- [ ] Handle cases where sandbox has expired or been garbage-collected
- [ ] Add logging for lifecycle transitions

## T5: Integration test with E2B API

- [ ] Create `packages/sandbox/src/__tests__/e2b-provider.test.ts`
- [ ] Skip tests if `E2B_API_KEY` is not set (use `describe.skipIf`)
- [ ] Test create -> run command -> read/write file -> shutdown flow
- [ ] Test hibernate -> resume flow
- [ ] Test error handling for expired/invalid sandbox IDs
- [ ] Clean up all test sandboxes in `afterAll`
