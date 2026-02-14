# E19-S01: Acceptance Criteria

## Outcome-Based Criteria

### AC1: User describes a mission and brain agent generates structured task proposals

- [ ] Sending a high-level mission message in a thread triggers the brain agent
- [ ] Brain agent returns 2+ task proposals for non-trivial missions
- [ ] Each proposal includes title, description, dependencies, and acceptance criteria
- [ ] Proposals appear as interactive cards in the thread view

### AC2: Task proposals have correct dependency structure

- [ ] Dependencies between proposals are correctly identified
- [ ] Dependency graph is acyclic (validated before insertion)
- [ ] Independent tasks are identified (no dependencies between them)
- [ ] Dependency relationships are visually indicated in the UI

### AC3: Task proposals are editable

- [ ] Users can edit proposal title, description, and acceptance criteria inline
- [ ] Users can add/remove dependencies between proposals
- [ ] Edits are saved and persisted
- [ ] Edit history is visible (original vs modified)

### AC4: Proposals render correctly in the thread view

- [ ] Task proposals render as styled cards with clear sections
- [ ] Each card shows title, description, dependencies, and acceptance criteria
- [ ] Cards have action buttons (approve, edit, dismiss)
- [ ] Cards update in real-time via WebSocket
