# E19-S01: Tasks

## T1: Create `apps/api/src/services/brain-agent.ts` -- high-level mission decomposition

- [ ] Create brain agent service with `decomposeMission(threadId, mission)` function
- [ ] Call the AI model with the mission decomposition prompt
- [ ] Parse the structured output into TaskProposal objects
- [ ] Handle edge cases: empty missions, overly vague requests, single-task missions
- [ ] Add error handling for API failures and malformed responses
- [ ] Add logging for mission decomposition events

## T2: Implement prompt template for mission -> task breakdown

- [ ] Create `apps/api/src/prompts/mission-decomposition.ts` with the prompt template
- [ ] Prompt should instruct the model to output: task title, description, dependencies, acceptance criteria, estimated complexity, suggested model
- [ ] Include context about the project (repo structure, tech stack, existing code)
- [ ] Include examples of well-structured task breakdowns
- [ ] Support customization of decomposition depth (shallow vs deep breakdown)

## T3: Generate TaskProposal objects from brain agent output

- [ ] Define `TaskProposal` type in `packages/types/`: `{ id, title, description, dependencies: string[], acceptanceCriteria: string[], estimatedCost: number, suggestedModel: string, status: 'proposed' | 'approved' | 'dismissed' }`
- [ ] Parse model output into TaskProposal objects with validation
- [ ] Assign temporary IDs to proposals for dependency references
- [ ] Validate dependency graph is acyclic (no circular dependencies)
- [ ] Handle partial output gracefully (some proposals may be malformed)

## T4: Insert TaskProposals into thread as structured messages

- [ ] Create a new message type `task_proposal` for thread messages
- [ ] Insert task proposals as structured message content (JSON payload)
- [ ] Each proposal message includes the full TaskProposal data
- [ ] Group related proposals into a single message (mission decomposition batch)
- [ ] Emit WebSocket event so clients receive proposals in real-time

## T5: Support user editing TaskProposals before approval

- [ ] Enable inline editing of proposal title and description
- [ ] Enable editing of acceptance criteria (add/remove/modify)
- [ ] Enable adding/removing dependencies between proposals
- [ ] Save edits to the proposal in the database
- [ ] Show edit history (original vs modified) with visual diff
