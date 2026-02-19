# E45-S02 Acceptance Criteria

- [x] Shared span name and attribute constants defined in `packages/types/src/telemetry.types.ts`
- [x] Turn processor instrumented with `turn.create`, `turn.compile_context`, `turn.dispatch_agent` spans
- [x] Queue processor instrumented with `queue.enqueue`, `queue.dequeue`, `queue.process` spans
- [x] Sandbox manager instrumented with `sandbox.provision`, `sandbox.teardown` spans
- [x] Daemon instrumented with `daemon.spawn`, `daemon.stream`, `daemon.deliver` spans
- [x] Span attributes capture structured metadata (thread ID, workspace ID, sandbox provider, model, etc.)
- [x] All existing tests pass
- [x] TypeScript compiles without new errors
