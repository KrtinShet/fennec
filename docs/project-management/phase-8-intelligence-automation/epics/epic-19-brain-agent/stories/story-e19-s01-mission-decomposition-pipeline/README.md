# E19-S01: Mission Decomposition Pipeline

## Description

Create the brain agent service that takes a high-level user mission and decomposes it into structured task proposals with dependencies, acceptance criteria, and cost estimates. Task proposals are inserted into the thread as interactive structured messages.

## Sprint

SPR-09 (Week 17 Day 1-3)

## Dependencies

- E03 (API Execution Services) -- agent execution infrastructure
- E08 (Session Continuity) -- persistent agent context

## Deliverables

- `brain-agent.ts` service for mission decomposition
- Prompt template for mission -> task breakdown
- TaskProposal type with dependencies and acceptance criteria
- TaskProposal messages rendered as cards in the thread view
- User editing of TaskProposals before approval

## Files Modified/Created

- `apps/api/src/services/brain-agent.ts` (new)
- `apps/api/src/prompts/mission-decomposition.ts` (new)
- `packages/types/src/task-proposal.ts` (new)
- `apps/web/src/components/thread/task-proposal-card.tsx` (new)
