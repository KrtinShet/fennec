# E19-S01: Acceptance Criteria

## Outcome-Based Criteria

### AC1: User describes a mission and brain agent generates structured task proposals

- [x] Sending a high-level mission message in a thread triggers the brain agent
- [x] Brain agent returns 2+ task proposals for non-trivial missions
- [x] Each proposal includes title, description, dependencies, and acceptance criteria
- [x] Proposals appear as interactive cards in the thread view

### AC2: Task proposals have correct dependency structure

- [x] Dependencies between proposals are correctly identified
- [x] Dependency graph is acyclic (validated before insertion)
- [x] Independent tasks are identified (no dependencies between them)
- [x] Dependency relationships are visually indicated in the UI

### AC3: Task proposals are editable

- [x] Users can edit proposal title, description, and acceptance criteria inline
- [x] Users can add/remove dependencies between proposals
- [x] Edits are saved and persisted
- [x] Edit history is visible (original vs modified)

### AC4: Proposals render correctly in the thread view

- [x] Task proposals render as styled cards with clear sections
- [x] Each card shows title, description, dependencies, and acceptance criteria
- [x] Cards have action buttons (approve, edit, dismiss)
- [x] Cards update in real-time via WebSocket
