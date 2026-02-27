# E07-S01 Tasks — Agent Spawn + Output Streaming

## T1. Execution Spawn [x]

When in execution mode and user confirms "build this", the chat agent calls `fennec_execute_task` (or a new chat-specific spawn). This spawns a new agent-claude-code process dedicated to building. The execution agent's output needs to stream into the chat thread.

## T2. Output Routing [x]

Execution agent JSONL output is parsed by `parser.ts` and routed to the chat thread's SSE stream. Each `ParsedMessage` becomes a chat message:

- `assistant` text → `'assistant'` role
- `tool_use` → `'tool_use'` role
- `tool_result` → `'tool_result'` role

## T3. Task Linkage [x]

When an execution agent is spawned for a specific task, link the agent session to both the task and the chat thread. Show "Building Task T14: Add authentication" header in the chat.

## T4. Progress Indicator [x]

While execution agent is running, show a progress bar or status line in the chat: "Agent working on T14... (2m 13s)" with pulsing animation. Update based on agent activity state (active/idle/stuck).

## T5. Completion Message [x]

When execution agent completes, add a completion card to the chat: "Task T14 completed. Files modified: 3. Tests: passed." Pull from agent's final output summary.

## T6. Verification [x]

- Spawn execution agent from chat
- Output streams into conversation
- Task linkage shows in chat
- Progress indicator updates
- Completion card appears

## Estimate

12 hours (2 days)
