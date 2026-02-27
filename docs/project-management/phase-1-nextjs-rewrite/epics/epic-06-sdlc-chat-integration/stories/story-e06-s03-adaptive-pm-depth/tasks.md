# E06-S03 Tasks — AI-Adaptive PM Depth

## T1. Complexity Classifier

Create a classification function (can start as rule-based, later upgrade to LLM-based). Input: user request text + thread context. Output: complexity level (`TRIVIAL`, `SIMPLE`, `STANDARD`, `CRITICAL`). Rules: short requests with clear action → TRIVIAL, multi-feature requests → STANDARD, platform-level changes → CRITICAL.

## T2. Depth Routing

Based on complexity level, adjust the SDLC flow:

- **TRIVIAL** → create task directly (skip idea/elaboration/proposal)
- **SIMPLE** → create idea + proposal + tasks (skip elaboration)
- **STANDARD** → full lifecycle (idea → elaboration → proposal → tasks)
- **CRITICAL** → full lifecycle + require human approval at each stage

## T3. Adaptive System Prompt

Inject depth-specific instructions into the agent's system prompt:

- **TRIVIAL**: "Create a task directly for this request."
- **STANDARD**: "Walk through the full SDLC: create an idea, elaborate with questions, create a proposal, then create tasks."
- **CRITICAL**: "Pause after each stage and wait for human approval before proceeding."

## T4. Classification UI

Show the detected complexity level in the chat UI as a small badge after the user's message. Allow user to override ("This is actually more complex, use full workflow"). Store classification in thread metadata.

## T5. Workflow Engine Integration

Connect to the existing `WorkflowEngine` in `packages/sdlc`. When tasks are created with a specific depth, the workflow engine should create the appropriate workflow instance (full vs light).

## T6. Verification

- Simple request → direct task creation
- Complex request → full SDLC flow
- User can override classification
- Workflow instances created with correct type
- Badge shows in UI

## Estimate

10 hours (1.5 days)
