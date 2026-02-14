# E15-S03: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Flows can be created, listed, run, and approved through the real API

- [ ] Creating a flow via the UI persists it to the database and appears in the flow list
- [ ] Flow list page shows all flows for the current workspace
- [ ] Flow runs display execution status and step progress
- [ ] Flow approvals can be approved or rejected from the UI

### AC2: Flow CRUD operations work end-to-end

- [ ] Create flow: form submission creates a flow via the API and it appears in the list
- [ ] Update flow: editing a flow persists changes and the list reflects updates
- [ ] Delete flow: removing a flow removes it from the database and the list

### AC3: No mock fallbacks remain in flow hooks

- [ ] `flow.ts` contains no mock data references or `USE_REAL_API` conditionals
- [ ] All flow hooks use real API endpoints unconditionally

### AC4: UI renders correctly with real data

- [ ] Flow list, detail, and approval pages render without errors
- [ ] Loading states display correctly while fetching
- [ ] Empty states display correctly when no flows/runs/approvals exist
