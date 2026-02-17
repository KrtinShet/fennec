# E37-S01 Tasks - Complete Type Definitions

## T1: Create Type Files for Missing Entities

**Status**: Not Started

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

- [ ] Research each entity in `packages/db/src/schema/` to understand fields
- [ ] Create consistent type structure (interface with all fields, mark nullable fields with `| null`)
- [ ] Use proper TypeScript conventions (readonly fields where appropriate)
- [ ] Include JSDoc comments for complex fields
- [ ] Each file exports one named type plus optional helper types

**Dependencies:**

- Must follow the entity structure in Drizzle schema
- Coordinate with E36 if schema changes occur

---

## T2: Fix Date vs String Inconsistency in billing.ts

**Status**: Not Started

In `packages/types/src/billing.ts`, audit and fix Date vs String inconsistency:

**File**: `packages/types/src/billing.ts`

**Current Issue:**

- Some billing entities use `string` for date fields (createdAt, updatedAt, periodStartAt, periodEndAt)
- Should be `Date` type for consistency with rest of codebase

**Tasks:**

- [ ] Open `packages/types/src/billing.ts`
- [ ] Identify all date fields using `string` type
- [ ] Change to `Date` type
- [ ] Update any related service or route code that assumes string dates
- [ ] Verify no `new Date()` parsing is needed upstream

**Checklist:**

- [ ] All timestamp fields use `Date | null` not `string | null`
- [ ] No string-to-date conversions needed in services consuming these types
- [ ] `pnpm typecheck` passes

---

## T3: Fix Incomplete Message Type

**Status**: Not Started

In `packages/types/src/message.ts`, add missing fields:

**File**: `packages/types/src/message.ts`

**Missing Fields:**

- `metadata` — Object for optional message metadata (e.g., model version, reasoning state)
- `source` — Enum or string (e.g., "user", "agent", "system")
- `tokenCount` — Number (for billing/tracking purposes)

**Tasks:**

- [ ] Open current Message type definition
- [ ] Add `source: "user" | "agent" | "system"` field
- [ ] Add `metadata?: Record<string, unknown>` field
- [ ] Add `tokenCount?: number` field
- [ ] Update JSDoc comments
- [ ] Verify usage in thread.ts and other message-consuming types

**Checklist:**

- [ ] Message type includes source, metadata, tokenCount
- [ ] Types are optional where appropriate
- [ ] No breaking changes to existing Message usage
- [ ] `pnpm typecheck` passes

---

## T4: Create and Export AgentModel Type Union

**Status**: Not Started

Create a global `AgentModel` type that defines all valid AI model identifiers:

**File**: `packages/types/src/agent-model.ts` (new file)

**Type Definition:**

```typescript
export type AgentModel = "claude" | "sonnet" | "opus" | "haiku";
```

(Adjust based on actual model names in use)

**Tasks:**

- [ ] Create `packages/types/src/agent-model.ts`
- [ ] Define `AgentModel` type union
- [ ] Export from `packages/types/src/index.ts`
- [ ] Find all references to model fields in:
  - `thread.ts` — model used in thread context
  - `task.ts` — model specified for task execution
  - `brain.ts` — model for brain agent
- [ ] Replace any `string` model type with `AgentModel`
- [ ] Run `pnpm typecheck` to verify

**Checklist:**

- [ ] `AgentModel` type created and exported
- [ ] thread.ts uses AgentModel for model field
- [ ] task.ts uses AgentModel for model field
- [ ] brain.ts uses AgentModel for model field
- [ ] Any other agent-related types using model field updated
- [ ] `pnpm typecheck` passes

---

## T5: Standardize Nullable vs Optional

**Status**: Not Started

Standardize the nullable vs optional pattern across all type files:

**Convention to Enforce:**

- **DB-backed fields** (always in DB row): use `| null` if nullable, no `?` for optional
- **Optional API fields**: use `?` (optional property)
- **Consistently mark DB timestamps**: `createdAt: Date`, `updatedAt: Date`, no null unless nullable in schema

**Tasks:**

- [ ] Audit all existing type files in `packages/types/src/`
- [ ] Identify inconsistent nullable/optional patterns
- [ ] Update to follow convention:
  - `fieldName: string | null` for nullable DB fields
  - `fieldName?: string` for truly optional API fields
  - `fieldName: Date` for non-nullable timestamps
- [ ] Document pattern in `packages/types/README.md` or CLAUDE.md

**Checklist:**

- [ ] No mixed `fieldName?: string | null` patterns (use one or the other)
- [ ] All DB-backed fields use `| null` if nullable
- [ ] Timestamps are `Date` not `string`
- [ ] All type files follow consistent pattern
- [ ] `pnpm typecheck` passes

---

## T6: Export All New Types from index.ts

**Status**: Not Started

**File**: `packages/types/src/index.ts`

Ensure all new types are exported from the package root:

**Tasks:**

- [ ] Open `packages/types/src/index.ts`
- [ ] Add export for each new type file:
  - credential
  - mcp-config
  - setup-script
  - onboarding
  - automation
  - flow
  - flow-run-step
  - activity
  - cost
  - thread-turn
  - environment
  - skills
  - workspace-settings
  - integration
  - knowledge
  - webhook-flow
  - persona
- [ ] Add export for AgentModel
- [ ] Verify all existing types still exported
- [ ] Run `pnpm typecheck` to verify no circular imports

**Checklist:**

- [ ] All 16 new types exported from index.ts
- [ ] AgentModel exported
- [ ] No duplicate exports
- [ ] No circular dependencies
- [ ] `pnpm typecheck` passes

---

## T7: Run Verification

**Status**: Not Started

**Tasks:**

- [ ] Run `pnpm typecheck` from project root
- [ ] Verify all type errors cleared (except known pre-existing issues)
- [ ] Run `pnpm lint` to check for type-related lint issues
- [ ] Run `pnpm test` to verify no type-related test failures
- [ ] Document any unexpected errors or edge cases

**Checklist:**

- [ ] `pnpm typecheck` passes
- [ ] No new typecheck errors introduced
- [ ] `pnpm lint` passes for types package
- [ ] `pnpm test` passes (all tests)
- [ ] Verification results logged
