# E34-S03 Tasks

## T1. Fix Flow Timeout Timer

**Description**: In `apps/api/src/services/flow-engine.ts` (lines 120-125), clear the setTimeout timer in a finally block when flow completes before timeout.

**Current State**:

```typescript
// Timer is set but never cleared
const timeoutId = setTimeout(() => {
  // timeout handler
}, flow.timeoutMs);

// Flow execution code
// But if flow completes, timer is never cleared!
```

**Required Change**:

```typescript
let timeoutId: NodeJS.Timeout | null = null;

try {
  timeoutId = setTimeout(() => {
    // timeout handler
    markFlowTimedOut(flowId);
  }, flow.timeoutMs);

  // Flow execution code
  await executeFlow(flow);
} finally {
  // Always clear the timer when flow completes
  if (timeoutId) {
    clearTimeout(timeoutId);
  }
}
```

**Rationale**: Uncleaned timers accumulate in memory, causing resource leaks and eventual memory exhaustion. Each completed flow without this cleanup leaves a timer dangling.

**Acceptance**:

- [x] setTimeout timer is stored in a variable
- [x] Finally block exists and always executes
- [x] clearTimeout is called on the timer ID
- [x] Timer is cleared whether flow completes successfully or errors
- [x] Service passes typecheck
- [x] No lint errors introduced

---

## T2. Fix Webhook Mapping Null Check

**Description**: In `apps/api/src/services/webhook-flow.ts` (lines 80-87), add null check before returning webhook mapping result.

**Current State**:

```typescript
const row = await db.query.webhookMappings.findFirst({
  where: eq(schema.webhookMappings.id, mappingId),
});

return row; // Could be undefined!
```

**Required Change**:

```typescript
const row = await db.query.webhookMappings.findFirst({
  where: eq(schema.webhookMappings.id, mappingId),
});

if (!row) {
  throw new NotFoundError("Webhook mapping not found");
}

return row;
```

**Rationale**: Returning undefined instead of throwing an error allows null-reference errors to bubble up later in the call stack. Proper error handling at the retrieval point provides clear 404 responses.

**Acceptance**:

- [x] Query result is checked for null/undefined
- [x] NotFoundError is thrown if row is missing
- [x] Function never returns undefined
- [x] Service passes typecheck
- [x] No lint errors introduced

---

## T3. Fix Webhook Delete Check

**Description**: In `apps/api/src/services/webhook-flow.ts` (lines 89-99), use `.returning()` and check for empty result.

**Current State**:

```typescript
// Delete without checking if it actually deleted anything
await db
  .delete(schema.webhookMappings)
  .where(eq(schema.webhookMappings.id, mappingId));
```

**Required Change**:

```typescript
// Delete and verify something was actually deleted
const result = await db
  .delete(schema.webhookMappings)
  .where(eq(schema.webhookMappings.id, mappingId))
  .returning();

if (result.length === 0) {
  throw new NotFoundError("Webhook mapping not found");
}
```

**Rationale**: Without verification, silent failures occur when trying to delete non-existent resources. The client never knows the delete failed. Using .returning() and checking the result provides proper error feedback.

**Acceptance**:

- [x] Delete uses .returning() to get affected rows
- [x] Result is checked for empty array
- [x] NotFoundError is thrown if nothing was deleted
- [x] Clients receive proper 404 for missing resources
- [x] Service passes typecheck
- [x] No lint errors introduced

---

## T4. Add Tests

**Description**: Create tests verifying proper resource cleanup and null checking.

**Test Coverage**:

- [x] Flow timeout timer is cleared when flow completes successfully
- [x] Flow timeout timer is cleared when flow errors
- [x] Webhook mapping retrieval throws NotFoundError for missing ID
- [x] Webhook mapping retrieval never returns undefined
- [x] Webhook delete throws NotFoundError for missing ID
- [x] Webhook delete doesn't silently succeed for missing resources
- [x] No timer accumulation over repeated flow executions
- [x] Memory usage is stable during long-running tests

**Test File**: `apps/api/src/__tests__/resource-management.test.ts`

**Acceptance**:

- [x] All resource management tests pass
- [x] Tests verify cleanup, not just execution
- [x] 100% of fixed code paths are covered
- [x] No failing tests introduced
