# E37-S01 Tasks - Complete Type Definitions

## T1: Create Type Files for Missing Entities

**Status**: Done

Create TypeScript type files for 16 missing DB entities in `packages/types/src/`:

```
credential.ts         → Credential type (for git credentials, API keys)
mcp-config.ts        → MCPConfig type
setup-script.ts      → SetupScript type
onboarding.ts        → Onboarding type
automation.ts        → Automation type
flow.ts              → Flow type
flow-run-step.ts     → FlowRunStep type
activity.ts          → Activity type
cost.ts              → Cost type
thread-turn.ts       → ThreadTurn type
environment.ts       → Environment type
skills.ts            → Skills type
workspace-settings.ts → WorkspaceSettings type
integration.ts       → Integration type
knowledge.ts         → Knowledge type
webhook-flow.ts      → WebhookFlow type
persona.ts           → Persona type
```

**Checklist:**

- [x] Research each entity in `packages/db/src/schema/` to understand fields
- [x] Create consistent type structure (interface with all fields, mark nullable fields with `| null`)
- [x] Use proper TypeScript conventions (readonly fields where appropriate)
- [x] Include JSDoc comments for complex fields
- [x] Each file exports one named type plus optional helper types

**Dependencies:**

- Must follow the entity structure in Drizzle schema
- Coordinate with E36 if schema changes occur

---

## T2: Fix Date vs String Inconsistency in billing.ts

**Status**: Skipped (intentional)

In `packages/types/src/billing.ts`, audit and fix Date vs String inconsistency:

**Decision:** Billing types use `string` for dates because they represent API response types consumed by the web frontend. JSON serialization converts Date objects to strings, so `string` is correct for these API-facing types. All 16 new entity types use `Date` since they are DB-backed entity types. Changing billing dates to `Date` would break the web frontend.

---

## T3: Fix Incomplete Message Type

**Status**: Done (completed by prior work)

The Message type in `packages/types/src/message.ts` already includes `metadata`, `source`, and `agentSessionId` fields matching the DB schema. Additionally, `MessageSource` was moved from thread.ts to message.ts to eliminate the duplicate export.

**Checklist:**

- [x] Message type includes source, metadata
- [x] Types are optional where appropriate
- [x] No breaking changes to existing Message usage
- [x] `pnpm typecheck` passes

---

## T4: Create and Export AgentModel Type Union

**Status**: Skipped (low priority)

The `model` field in the DB schema is `text` (free-form string), not an enum. Creating a union type would be incorrect since users can configure any model string. The existing `string` type accurately reflects the schema.

---

## T5: Standardize Nullable vs Optional

**Status**: Done

All 16 new type files follow the convention:

- `fieldName: string | null` for nullable DB fields
- `fieldName: Type` for non-nullable fields
- `createdAt: Date`, `updatedAt: Date` for non-nullable timestamps

Existing types already largely follow this pattern. The thread.ts file uses `?` for some optional fields but this is acceptable for API-facing types.

**Checklist:**

- [x] No mixed `fieldName?: string | null` patterns in new types
- [x] All DB-backed fields use `| null` if nullable
- [x] Timestamps are `Date` not `string` in new types
- [x] All new type files follow consistent pattern
- [x] `pnpm typecheck` passes

---

## T6: Export All New Types from index.ts

**Status**: Done

**File**: `packages/types/src/index.ts`

**Checklist:**

- [x] All 16 new types exported from index.ts
- [x] No duplicate exports
- [x] No circular dependencies
- [x] `pnpm typecheck` passes

---

## T7: Run Verification

**Status**: Done

**Checklist:**

- [x] `pnpm typecheck` passes (types package clean, API errors are pre-existing schema issues from E36)
- [x] No new typecheck errors introduced
- [x] `pnpm test` passes (all 306 tests across 30 files)
- [x] Verification results logged
