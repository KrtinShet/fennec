# E19-S02: Tasks

## T1: Create TaskProposal card component in thread view

- [ ] Create `task-proposal-card.tsx` with structured layout: title, description, dependencies, acceptance criteria
- [ ] Use card styling consistent with Fennec design (dark theme, orange accents)
- [ ] Show proposal status: proposed (default), approved (green), dismissed (gray)
- [ ] Display estimated cost and suggested model
- [ ] Show dependency links as clickable references to other proposals

## T2: Implement approve/edit/dismiss actions on proposals

- [ ] Add "Approve" button that transitions proposal status to approved
- [ ] Add "Edit" button that enables inline editing of proposal fields
- [ ] Add "Dismiss" button that marks proposal as dismissed (with optional reason)
- [ ] Add "Approve All" button for batch approval of all pending proposals
- [ ] Show confirmation dialog for batch approval
- [ ] Disable approve if dependencies are not yet approved

## T3: Approved proposals create task records with dependencies

- [ ] On approval, create a task record in the database from the proposal data
- [ ] Set task title, description, and acceptance criteria from the proposal
- [ ] Store dependency relationships in the task schema (array of blocker task IDs)
- [ ] Set task status to `queued` (ready for execution when dependencies clear)
- [ ] Link the task back to the originating thread and proposal

## T4: Tasks queue for execution in dependency order

- [ ] Update task queue processor to check dependency status before dispatching
- [ ] A task is dispatchable only when all its blocker tasks have status `complete`
- [ ] Tasks with no dependencies are immediately dispatchable
- [ ] On task completion, re-evaluate the queue for newly-unblocked tasks
- [ ] Add a visual dependency graph in the thread showing task execution order

## T5: Brain agent reviews completed task output for quality

- [ ] After a worker agent completes a task, invoke the brain agent to review the output
- [ ] Brain agent checks: did the output meet the acceptance criteria?
- [ ] If review passes, mark task as `complete`
- [ ] If review fails, create a follow-up task or send the task back for re-execution
- [ ] Insert review results as a message in the thread
