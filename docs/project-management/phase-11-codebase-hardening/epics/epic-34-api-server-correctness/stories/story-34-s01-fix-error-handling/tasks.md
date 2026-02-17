# E34-S01 Tasks

## T1. Fix Thread Service Errors

**Description**: In `apps/api/src/services/thread.ts` (lines 129-143), import ConflictError and ForbiddenError from `../lib/errors` instead of defining local versions.

**Current State**:

```typescript
// Incorrectly defined locally at lines 129-143
class ConflictError extends Error { ... }
class ForbiddenError extends Error { ... }
```

**Required Change**:

```typescript
// Import from shared error library
import { ConflictError, ForbiddenError } from "../lib/errors";
```

**Acceptance**:

- [x] ConflictError and ForbiddenError are imported from `../lib/errors`
- [x] No local error class definitions remain in thread service
- [x] Service passes typecheck
- [x] No lint errors introduced

---

## T2. Fix Flow Engine Errors

**Description**: In `apps/api/src/services/flow-engine.ts` (lines 37-60), make FlowPausedError, StepTimeoutError, and FlowTimeoutError extend AppError with appropriate HTTP status codes.

**Current State**:

```typescript
// Custom error classes not extending AppError
class FlowPausedError extends Error { ... }
class StepTimeoutError extends Error { ... }
class FlowTimeoutError extends Error { ... }
```

**Required Change**:

```typescript
import { AppError } from "../lib/errors";

class FlowPausedError extends AppError {
  constructor(message: string) {
    super("FLOW_PAUSED", message, 425); // 425 Too Early
  }
}

class StepTimeoutError extends AppError {
  constructor(message: string) {
    super("STEP_TIMEOUT", message, 408); // 408 Request Timeout
  }
}

class FlowTimeoutError extends AppError {
  constructor(message: string) {
    super("FLOW_TIMEOUT", message, 408); // 408 Request Timeout
  }
}
```

**Acceptance**:

- [x] All three error classes extend AppError
- [x] Each error has appropriate HTTP status code (425, 408, or 408)
- [x] Service passes typecheck
- [x] No lint errors introduced

---

## T3. Fix Flow Routes Error Handling

**Description**: In `apps/api/src/routes/flow.ts`, add try/catch with handleError() to all 13 route handlers.

**Current State**: Route handlers may throw uncaught errors that return generic 500 responses.

**Required Change**: Wrap handler logic in try/catch:

```typescript
router.post("/start", async (c) => {
  try {
    // existing handler logic
    return c.json({ success: true });
  } catch (error) {
    return handleError(c, error);
  }
});
```

**Handler List**:

- POST /start
- POST /pause
- POST /resume
- POST /cancel
- POST /step
- GET /:id
- GET /:id/status
- POST /:id/retry
- POST /:id/rollback
- GET /:id/logs
- DELETE /:id/logs
- POST /:id/webhook
- GET /:id/config

**Acceptance**:

- [x] All 13 handlers have try/catch with handleError()
- [x] No handler throws uncaught exceptions
- [x] Routes pass typecheck
- [x] No lint errors introduced

---

## T4. Add Tests Verifying HTTP Status Codes

**Description**: Create tests verifying correct HTTP status codes for error scenarios.

**Test Coverage**:

- [x] ConflictError (thread lock) returns 409
- [x] ForbiddenError (thread access) returns 403
- [x] FlowPausedError returns 425
- [x] StepTimeoutError returns 408
- [x] FlowTimeoutError returns 408
- [x] AppError with custom status codes returns correct status
- [x] Unknown errors fall back to 500

**Test File**: `apps/api/src/__tests__/error-handling.test.ts`

**Acceptance**:

- [x] All error type tests pass
- [x] Tests verify HTTP status code, not just error type
- [x] 100% of error paths are covered
- [x] No failing tests introduced
