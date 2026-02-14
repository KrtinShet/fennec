# E07-S03: Git Checkpoint Flow

## Description

Implement the end-to-end checkpoint flow that runs after every agent turn completion: stage changes, commit with AI-generated message, push to remote, and create/update PR. This includes merge conflict detection and retry logic for failed git operations.

## Sprint

SPR-04 (Week 7 Day 4-5)

## Dependencies

- E07-S01 (Branch Management) -- git operations
- E07-S02 (PR Creation) -- auto-PR creation and commit messages

## Deliverables

- Checkpoint orchestration function
- Merge conflict detection and reporting
- Git operation retry logic
- Diff stats tracking on thread records

## Files Modified/Created

- `apps/api/src/services/git-operations.ts` (extend with checkpoint flow)
- `packages/db/src/schema/thread.ts` (add diff stats columns)
