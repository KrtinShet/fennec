# E45-S02 Tasks

- [x] Define shared span name constants in `packages/types/src/telemetry.types.ts`
- [x] Define shared span attribute key constants in `packages/types/src/telemetry.types.ts`
- [x] Export telemetry types from `packages/types/src/index.ts`
- [x] Add spans to `apps/api/src/services/turn-processor.ts` (`turn.create`, `turn.compile_context`, `turn.dispatch_agent`)
- [x] Add spans to `apps/api/src/services/queue.ts` (`queue.enqueue`, `queue.dequeue`, `queue.process`)
- [x] Add spans to `apps/api/src/services/sandbox-manager.ts` (`sandbox.provision`, `sandbox.setup`, `sandbox.teardown`)
- [x] Add spans to `packages/daemon/src/daemon.ts` (`daemon.spawn`, `daemon.stream`, `daemon.deliver`)
- [x] Verify typecheck passes (ignore pre-existing budget/cost errors)
- [x] Verify all tests pass (ignore pre-existing middleware test failure)
