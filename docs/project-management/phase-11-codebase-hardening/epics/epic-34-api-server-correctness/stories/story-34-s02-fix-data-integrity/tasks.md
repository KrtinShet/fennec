# E34-S02 Tasks

## T1. Fix Billing DB Import

**Description**: In `apps/api/src/services/billing.ts` (line 9), change DB import from package export to local lib path.

**Current State**:

```typescript
import type { DB } from "@fennec/db";
```

**Required Change**:

```typescript
import type { DB } from "../lib/db";
```

**Rationale**: The billing service should use the local database connection instance from the API's lib directory, not the package export. This ensures it uses the same connection pool as other services.

**Acceptance**:

- [ ] DB is imported from `../lib/db`
- [ ] Service passes typecheck
- [ ] Service can connect to database
- [ ] No lint errors introduced

---

## T2. Fix CLI Thread Creation

**Description**: In `apps/api/src/routes/cli.ts` (line 67), look up project's workspaceId before calling createThread instead of passing empty string.

**Current State**:

```typescript
const thread = await threadService.createThread({
  projectId,
  workspaceId: "", // Empty - wrong!
  createdBy: userId,
});
```

**Required Change**:

```typescript
// First lookup the project to get its workspaceId
const project = await db.query.projects.findFirst({
  where: eq(schema.projects.id, projectId),
});

if (!project) {
  throw new NotFoundError("Project not found");
}

const thread = await threadService.createThread({
  projectId,
  workspaceId: project.workspaceId, // Correct!
  createdBy: userId,
});
```

**Rationale**: Threads must be created with their proper workspace context. Passing an empty string causes data inconsistency and prevents proper workspace-level filtering.

**Acceptance**:

- [ ] Project lookup occurs before createThread call
- [ ] workspaceId is retrieved from project record
- [ ] NotFoundError thrown if project doesn't exist
- [ ] Thread is created with correct workspace context
- [ ] Service passes typecheck
- [ ] No lint errors introduced

---

## T3. Fix Automation Validation

**Description**: In `apps/api/src/services/automation.ts` (line 256-260), when only config is provided (without triggerType), fetch existing type and validate against it.

**Current State**:

```typescript
// If only config provided without triggerType, validation is skipped
if (config && !triggerType) {
  // Incomplete: just update config without validation
  automation.config = config;
}
```

**Required Change**:

```typescript
if (config && !triggerType) {
  // Fetch existing triggerType and validate new config against it
  const existingAutomation = await db.query.automations.findFirst({
    where: eq(schema.automations.id, automationId),
  });

  if (!existingAutomation?.triggerType) {
    throw new BadRequestError(
      "Cannot update config without existing trigger type",
    );
  }

  // Validate config against existing trigger type
  validateTriggerConfig(config, existingAutomation.triggerType);
  automation.config = config;
}
```

**Rationale**: When updating only the config, we must still validate it against the automation's trigger type. Without this, invalid configs can be saved, causing failures during execution.

**Acceptance**:

- [ ] Existing trigger type is fetched before validation
- [ ] BadRequestError thrown if trigger type is missing
- [ ] Config is validated against existing trigger type
- [ ] Invalid configs are rejected
- [ ] Service passes typecheck
- [ ] No lint errors introduced

---

## T4. Fix Cron Field Mismatch

**Description**: In `apps/api/src/services/flow-engine.ts` (line 660-716), use `triggerConfig.schedule` consistently instead of mixing `triggerConfig.cron` and `triggerConfig.schedule`.

**Current State**:

```typescript
// Inconsistent field usage
if (triggerConfig.cron) { ... }
// and elsewhere
if (triggerConfig.schedule) { ... }
```

**Required Change**:

```typescript
// Use schedule consistently throughout
if (triggerConfig.schedule) { ... }
// Replace all triggerConfig.cron with triggerConfig.schedule
```

**Rationale**: Mixing field names causes some scheduling logic to work while others don't, leading to silent failures. The canonical field name is `schedule`.

**Acceptance**:

- [ ] All references to `triggerConfig.cron` are changed to `triggerConfig.schedule`
- [ ] Field name is consistent throughout the flow engine
- [ ] Cron scheduling works correctly
- [ ] Service passes typecheck
- [ ] No lint errors introduced

---

## T5. Fix Template Import

**Description**: In `apps/api/src/services/template-applier.ts` (line 1), handle missing `@fennec/templates` package gracefully or create the package.

**Current State**:

```typescript
import { templates } from "@fennec/templates"; // May not exist or be inaccessible
```

**Required Change** (Option A - Graceful Handling):

```typescript
let templates: Record<string, any> = {};
try {
  const templatesModule = await import("@fennec/templates");
  templates = templatesModule.templates;
} catch (error) {
  console.warn("Templates package not available, using empty templates");
}
```

**Or Option B - Create Package**:
If the package is meant to exist, create it at `packages/templates/` with proper exports.

**Rationale**: The template applier should not crash if templates are unavailable. It should either degrade gracefully or access a properly structured templates package.

**Acceptance**:

- [ ] Template import doesn't cause crashes if package is missing
- [ ] Default or cached templates are used as fallback
- [ ] Service passes typecheck
- [ ] Service logs warning if templates are unavailable
- [ ] No lint errors introduced

---

## T6. Add Tests for Each Fix

**Description**: Create comprehensive tests for all data integrity fixes.

**Test Coverage**:

- [ ] Billing service uses correct DB connection
- [ ] CLI thread creation queries project and uses its workspaceId
- [ ] CLI thread creation throws NotFoundError for missing project
- [ ] Automation validation fetches existing trigger type
- [ ] Automation validation throws error if trigger type is missing
- [ ] Automation validation validates config against trigger type
- [ ] Invalid automation configs are rejected
- [ ] Cron scheduling uses schedule field consistently
- [ ] Template applier handles missing templates gracefully
- [ ] All tests verify data consistency, not just happy path

**Test File**: `apps/api/src/__tests__/data-integrity.test.ts`

**Acceptance**:

- [ ] All data integrity tests pass
- [ ] Tests cover both success and failure scenarios
- [ ] 100% of fixed code paths are covered
- [ ] No failing tests introduced
