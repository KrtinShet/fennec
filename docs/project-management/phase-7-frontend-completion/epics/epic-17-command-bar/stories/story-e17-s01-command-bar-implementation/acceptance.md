# E17-S01: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Cmd+K opens command bar

- [ ] Pressing Cmd+K (Mac) or Ctrl+K (Windows/Linux) opens the command bar
- [ ] Command bar appears as a centered dialog/modal with a search input
- [ ] Pressing Escape or clicking outside closes the command bar
- [ ] Focus is automatically placed in the search input when opened

### AC2: Can search and navigate to any entity

- [ ] Typing a thread title shows matching threads in results
- [ ] Typing a task title shows matching tasks in results
- [ ] Typing a project name shows matching projects in results
- [ ] Selecting a result navigates to the corresponding page
- [ ] Results are grouped by entity type with appropriate icons

### AC3: Recent history works

- [ ] Recently accessed items appear when the command bar opens with empty search
- [ ] History updates when navigating to new entities
- [ ] History persists across page reloads (localStorage)
- [ ] Maximum of 10 items are shown

### AC4: Fuzzy search provides relevant results

- [ ] Fuzzy matching finds results even with typos or partial input
- [ ] Matched characters are highlighted in the results
- [ ] Results are sorted by relevance score
- [ ] Search is responsive (no noticeable delay)
