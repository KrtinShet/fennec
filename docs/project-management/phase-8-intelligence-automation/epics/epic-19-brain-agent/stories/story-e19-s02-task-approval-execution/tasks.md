# E19-S02: Tasks

## T1: Create TaskProposal card component in thread view

- [x] Create `task-proposal-card.tsx` with structured layout: title, description, dependencies, acceptance criteria
- [x] Use card styling consistent with Fennec design (dark theme, orange accents)
- [x] Show proposal status: proposed (default), approved (green), dismissed (gray)
- [x] Display estimated cost and suggested model
- [x] Show dependency links as clickable references to other proposals

## T2: Implement approve/edit/dismiss actions on proposals

- [x] Add "Approve" button that transitions proposal status to approved
- [x] Add "Edit" button that enables inline editing of proposal fields
- [x] Add "Dismiss" button that marks proposal as dismissed (with optional reason)
- [x] Add "Approve All" button for batch approval of all pending proposals
- [x] Show confirmation dialog for batch approval
- [x] Disable approve if dependencies are not yet approved

## T3: Approved proposals create task records with dependencies

- [x] On approval, create a task record in the database from the proposal data
- [x] Set task title, description, and acceptance criteria from the proposal
- [x] Store dependency relationships in the task schema (array of blocker task IDs)
- [x] Set task status to `queued` (ready for execution when dependencies clear)
- [x] Link the task back to the originating thread and proposal

## T4: Tasks queue for execution in dependency order

- [x] Update task queue processor to check dependency status before dispatching
- [x] A task is dispatchable only when all its blocker tasks have status `complete`
- [x] Tasks with no dependencies are immediately dispatchable
- [x] On task completion, re-evaluate the queue for newly-unblocked tasks
- [x] Add a visual dependency graph in the thread showing task execution order

## T5: Brain agent reviews completed task output for quality

- [x] After a worker agent completes a task, invoke the brain agent to review the output
- [x] Brain agent checks: did the output meet the acceptance criteria?
- [x] If review passes, mark task as `complete`
- [x] If review fails, create a follow-up task or send the task back for re-execution
- [x] Insert review results as a message in the thread
