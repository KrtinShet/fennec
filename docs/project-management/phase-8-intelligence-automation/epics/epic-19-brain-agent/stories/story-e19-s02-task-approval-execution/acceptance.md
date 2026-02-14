# E19-S02: Acceptance Criteria

## Outcome-Based Criteria

### AC1: TaskProposals can be approved, creating tasks

- [ ] Clicking "Approve" on a proposal creates a task record in the database
- [ ] Task inherits title, description, and acceptance criteria from the proposal
- [ ] Task has correct dependency metadata (blocker IDs)
- [ ] Proposal card shows "Approved" status after approval

### AC2: Tasks execute in dependency order

- [ ] Tasks with no dependencies begin execution immediately after approval
- [ ] Tasks with dependencies wait until all blockers are complete
- [ ] Completing a blocker task triggers re-evaluation of dependent tasks
- [ ] The full dependency chain executes correctly end-to-end

### AC3: Brain agent reviews completed tasks

- [ ] After task completion, brain agent reviews the output against acceptance criteria
- [ ] Review results appear as a message in the thread
- [ ] Passing review marks the task as complete
- [ ] Failing review creates a follow-up task or re-queues the original

### AC4: Dismiss and edit actions work

- [ ] Dismissing a proposal removes it from the active set
- [ ] Editing a proposal updates the proposal data and UI
- [ ] Batch approval ("Approve All") approves all pending proposals at once
