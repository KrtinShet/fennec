# E19: Brain Agent (Mission Decomposition)

## Overview

Build the brain agent that decomposes high-level user missions into structured task proposals with dependencies, acceptance criteria, and cost estimates. Approved proposals become tasks that execute in dependency order, with independent tasks running in parallel sandboxes.

## Priority

MEDIUM -- Key differentiator for Fennec's autonomous workflow but requires stable execution pipeline.

## Dependencies

- E03 (API Execution Services) -- task execution infrastructure
- E08 (Session Continuity) -- agents need persistent context across sessions

## Stories

| ID      | Story                                                                                              | Estimate        | Status      |
| ------- | -------------------------------------------------------------------------------------------------- | --------------- | ----------- |
| E19-S01 | [Mission Decomposition Pipeline](./stories/story-e19-s01-mission-decomposition-pipeline/README.md) | Week 17 Day 1-3 | Not Started |
| E19-S02 | [Task Approval & Execution](./stories/story-e19-s02-task-approval-execution/README.md)             | Week 17 Day 3-5 | Not Started |
| E19-S03 | [Parallel Worker Execution](./stories/story-e19-s03-parallel-worker-execution/README.md)           | Week 18 Day 1-2 | Not Started |

## Technical Notes

- Brain agent uses a specialized prompt template for mission decomposition
- TaskProposal objects are rendered as interactive cards in the thread view
- Users can edit proposals before approving to refine the decomposition
- Dependency graph determines execution order: independent tasks run in parallel
- Brain agent reviews completed task output for quality assurance
