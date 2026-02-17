# E36-S04 - Tasks

## T1: Wire up daemon MessageDelivery class

**Location**: `packages/daemon/src/daemon.ts`

**Issue**: Daemon has inline message delivery logic that duplicates tested code in `packages/daemon/src/delivery.ts`. Using untested inline code is a source of reliability bugs.

**Current State**: Daemon likely has inline code that batches messages, retries, and delivers to API.

**Resolution**: Replace inline delivery logic with the tested `MessageDelivery` class from `delivery.ts`.

**Steps**:

1. Examine `packages/daemon/src/delivery.ts` to understand MessageDelivery class interface
2. Review `packages/daemon/src/daemon.ts` around message delivery logic
3. Replace inline logic with MessageDelivery instance
4. Pass required dependencies (logger, API client, etc.)
5. Verify behavior matches existing inline implementation

**Example pattern**:

```typescript
// Before: inline delivery logic
messages.push(message);
if (messages.length >= batchSize) {
  await api.post("/api/daemon-event", messages);
  messages = [];
}

// After: using MessageDelivery class
const delivery = new MessageDelivery(api, logger);
await delivery.send(message); // Handles batching internally
```

**Verification**: All message delivery tests pass. Delivery behavior unchanged.

- [ ] Reviewed MessageDelivery class interface in delivery.ts
- [ ] Identified inline delivery logic in daemon.ts
- [ ] Replaced inline logic with MessageDelivery instance
- [ ] Passed all required dependencies correctly
- [ ] Verified delivery behavior unchanged
- [ ] Tested delivery with existing tests

---

## T2: Fix broadcast helper memory leak

**Location**: `packages/realtime/src/channels/broadcast-helpers.ts`

**Issue**: The `lastBroadcast` Map grows unbounded. Every unique broadcast message generates a new Map entry that's never removed, eventually consuming all available memory.

**Current State**: Map likely stores last broadcast timestamp per message key:

```typescript
const lastBroadcast = new Map<string, number>();
// Every message adds an entry: lastBroadcast.set(key, Date.now());
// Entries never expire
```

**Resolution**: Add TTL (time-to-live) or periodic cleanup to prevent unbounded growth.

**Option 1 - TTL Cleanup** (Recommended):

```typescript
const lastBroadcast = new Map<
  string,
  { timestamp: number; ttl: NodeJS.Timeout }
>();

function recordBroadcast(key: string) {
  const existing = lastBroadcast.get(key);
  if (existing) {
    clearTimeout(existing.ttl);
  }

  const ttl = setTimeout(() => {
    lastBroadcast.delete(key);
  }, 60000); // 60-second TTL

  lastBroadcast.set(key, { timestamp: Date.now(), ttl });
}
```

**Option 2 - Periodic Cleanup**:

```typescript
const lastBroadcast = new Map<string, number>();

// Cleanup every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, timestamp] of lastBroadcast.entries()) {
    if (now - timestamp > 300000) {
      // 5 minutes
      lastBroadcast.delete(key);
    }
  }
}, 300000);
```

**Verification**: Map size stays constant over time. Old entries are cleaned up.

- [ ] Located lastBroadcast Map in broadcast-helpers.ts
- [ ] Implemented TTL or periodic cleanup mechanism
- [ ] Verified Map doesn't grow unbounded
- [ ] Tested cleanup with monitoring

---

## T3: Fix idle timer leak

**Location**: `packages/realtime/src/channels/sandbox-channel.ts:174-187`

**Issue**: Timer created in `resetIdleTimer()` isn't stored or cleared properly, causing memory/resource leak. Each call to `resetIdleTimer()` creates a new timer without clearing the old one.

**Current State**: Likely looks like:

```typescript
resetIdleTimer() {
  const warningTimer = setTimeout(() => {
    this.emitWarning();
  }, this.warningThreshold);
  // warningTimer never stored, never cleared
}
```

**Resolution**: Store timer on PtySession instance and clear it in `resetIdleTimer()`.

**Example fix**:

```typescript
// In PtySession class
private warningTimer: NodeJS.Timeout | null = null;

resetIdleTimer() {
  // Clear existing timer if any
  if (this.warningTimer) {
    clearTimeout(this.warningTimer);
  }

  // Create new timer and store it
  this.warningTimer = setTimeout(() => {
    this.emitWarning();
  }, this.warningThreshold);
}

// In cleanup/destruction
destroy() {
  if (this.warningTimer) {
    clearTimeout(this.warningTimer);
  }
  // other cleanup...
}
```

**Verification**: Only one timer active per PtySession. Timers cleared on session end.

- [ ] Located resetIdleTimer in sandbox-channel.ts
- [ ] Added warningTimer property to PtySession
- [ ] Store timer when created
- [ ] Clear old timer before creating new one
- [ ] Clear timer in session cleanup/destruction
- [ ] Verified only one timer active per session

---

## T4: Add tests for each fix

**Test locations**: `packages/daemon/src/__tests__/`, `packages/realtime/src/__tests__/`

**T1 Test - MessageDelivery Integration**:

- [ ] Test that daemon uses MessageDelivery for message sending
- [ ] Test delivery retries on failure
- [ ] Test message batching works correctly

**T2 Test - Broadcast Helper Cleanup**:

- [ ] Test that old entries are cleaned up after TTL expires
- [ ] Test Map size stays bounded after many broadcasts
- [ ] Test that cleanup doesn't interfere with recent broadcasts

**T3 Test - Idle Timer Management**:

- [ ] Test that creating new timer clears old timer
- [ ] Test that timer fires at correct interval
- [ ] Test that multiple resets don't cause multiple timers
- [ ] Test that session destruction clears timer

**Verification**: All new tests pass. Coverage for fixed issues.

- [ ] Wrote test for MessageDelivery integration
- [ ] Wrote tests for broadcast helper cleanup
- [ ] Wrote tests for idle timer management
- [ ] All tests pass with `pnpm test`
- [ ] Added tests to appropriate test files
- [ ] Verified tests cover the fixed issues
