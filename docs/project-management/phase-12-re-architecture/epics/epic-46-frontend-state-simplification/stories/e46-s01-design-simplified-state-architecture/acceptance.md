# E46-S01 Acceptance Criteria

## Deliverable Requirements

### 1. State Inventory Complete

- **Criterion**: Every piece of frontend state has been catalogued with its current home and target home
- **Verification**:
  - `MIGRATION-MAP.md` lists all `useState`, `localStorage`, and context state
  - No state source is missing from the map
  - Each entry has a designated target: session store, React Query, or local UI state

### 2. Session Store Schema Defined

- **Criterion**: `SessionState` TypeScript interface is fully specified
- **Verification**:
  - All fields documented with types and descriptions
  - Store actions listed (setWorkspace, setProject, setActiveThread, toggleSidebar)
  - Selector hooks listed (useCurrentWorkspaceId, useCurrentProjectId, etc.)
  - Zustand middleware choices justified (immer, devtools)

### 3. WebSocket Cache Integration Designed

- **Criterion**: Each WebSocket event type maps to a specific React Query cache operation
- **Verification**:
  - `agent_output` → `setQueryData` with updater function defined
  - `status_change` → `setQueryData` on thread detail
  - `turn_complete` → `invalidateQueries` on messages
  - Streaming message cache shape defined (includes `isStreaming` flag)
  - Message ordering guarantee documented

### 4. Migration Order Defined

- **Criterion**: Stories E46-S02 through E46-S05 have a clear, dependency-ordered execution plan
- **Verification**:
  - `MIGRATION-MAP.md` specifies which context is removed in which story
  - No story removes a context before its dependents are migrated
  - Component impact list per context removal is present

### 5. Architecture Document Written

- **Criterion**: `ARCHITECTURE.md` captures the full design with before/after diagrams
- **Verification**:
  - Before: diagram showing 6 contexts + parallel streaming state + localStorage
  - After: diagram showing session store + React Query + WebSocket cache writes
  - Document is clear enough for another developer to implement without clarification

## Quality Gates

### 6. No Server Data in Session Store

- **Criterion**: Zustand store holds only IDs and UI state — never full objects from API
- **Verification**:
  - Review store schema: only `currentWorkspaceId` (string), not `currentWorkspace` (object)
  - Workspace/project objects are always fetched from React Query by ID

### 7. Architecture Sign-Off

- **Criterion**: Architecture reviewed and approved before E46-S02 begins
- **Verification**:
  - `ARCHITECTURE.md` reviewed
  - No unresolved questions about store shape or cache integration

## Testing Checklist

- [ ] State inventory audit complete — all contexts and localStorage documented
- [ ] Session store schema defined with TypeScript types
- [ ] WebSocket → cache mapping defined for all event types
- [ ] Migration order documented and dependency-safe
- [ ] `ARCHITECTURE.md` written
- [ ] `MIGRATION-MAP.md` written
- [ ] Architecture sign-off obtained before E46-S02 starts
