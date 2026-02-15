# E19-S01: Tasks

## T1: Create `apps/api/src/services/brain-agent.ts` -- high-level mission decomposition

- [x] Create brain agent service with `decomposeMission(threadId, mission)` function
- [x] Call the AI model with the mission decomposition prompt
- [x] Parse the structured output into TaskProposal objects
- [x] Handle edge cases: empty missions, overly vague requests, single-task missions
- [x] Add error handling for API failures and malformed responses
- [x] Add logging for mission decomposition events

## T2: Implement prompt template for mission -> task breakdown

- [x] Create `apps/api/src/prompts/mission-decomposition.ts` with the prompt template
- [x] Prompt should instruct the model to output: task title, description, dependencies, acceptance criteria, estimated complexity, suggested model
- [x] Include context about the project (repo structure, tech stack, existing code)
- [x] Include examples of well-structured task breakdowns
- [x] Support customization of decomposition depth (shallow vs deep breakdown)

## T3: Generate TaskProposal objects from brain agent output

- [x] Define `TaskProposal` type in `packages/types/`: `{ id, title, description, dependencies: string[], acceptanceCriteria: string[], estimatedCost: number, suggestedModel: string, status: 'proposed' | 'approved' | 'dismissed' }`
- [x] Parse model output into TaskProposal objects with validation
- [x] Assign temporary IDs to proposals for dependency references
- [x] Validate dependency graph is acyclic (no circular dependencies)
- [x] Handle partial output gracefully (some proposals may be malformed)

## T4: Insert TaskProposals into thread as structured messages

- [x] Create a new message type `task_proposal` for thread messages
- [x] Insert task proposals as structured message content (JSON payload)
- [x] Each proposal message includes the full TaskProposal data
- [x] Group related proposals into a single message (mission decomposition batch)
- [x] Emit WebSocket event so clients receive proposals in real-time

## T5: Support user editing TaskProposals before approval

- [x] Enable inline editing of proposal title and description
- [x] Enable editing of acceptance criteria (add/remove/modify)
- [x] Enable adding/removing dependencies between proposals
- [x] Save edits to the proposal in the database
- [x] Show edit history (original vs modified) with visual diff
