# E19-S02: Acceptance Criteria

## Outcome-Based Criteria

### AC1: TaskProposals can be approved, creating tasks

- [x] Clicking "Approve" on a proposal creates a task record in the database
- [x] Task inherits title, description, and acceptance criteria from the proposal
- [x] Task has correct dependency metadata (blocker IDs)
- [x] Proposal card shows "Approved" status after approval

### AC2: Tasks execute in dependency order

- [x] Tasks with no dependencies begin execution immediately after approval
- [x] Tasks with dependencies wait until all blockers are complete
- [x] Completing a blocker task triggers re-evaluation of dependent tasks
- [x] The full dependency chain executes correctly end-to-end

### AC3: Brain agent reviews completed tasks

- [x] After task completion, brain agent reviews the output against acceptance criteria
- [x] Review results appear as a message in the thread
- [x] Passing review marks the task as complete
- [x] Failing review creates a follow-up task or re-queues the original

### AC4: Dismiss and edit actions work

- [x] Dismissing a proposal removes it from the active set
- [x] Editing a proposal updates the proposal data and UI
- [x] Batch approval ("Approve All") approves all pending proposals at once
