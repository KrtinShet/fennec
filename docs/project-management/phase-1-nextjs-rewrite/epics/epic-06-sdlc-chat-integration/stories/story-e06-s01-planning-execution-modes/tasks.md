# E06-S01 Tasks — Planning + Execution Modes

## T1. Mode State

Add mode field to `chat_threads` table (`'planning' | 'execution'`). Default: `'planning'`. UI toggle button in chat header to switch modes. Mode persists per thread.

## T2. Planning Mode System Prompt

When agent spawns in planning mode, inject system prompt:

> "You are in PLANNING mode. You may: generate diagrams, write specifications, ask clarifying questions, analyze requirements, suggest architecture. You may NOT: create tasks, spawn execution agents, modify code, run commands. If the user asks you to build or implement, explain that they need to switch to Execution mode."

## T3. Execution Mode System Prompt

When agent spawns in execution mode, inject system prompt:

> "You are in EXECUTION mode. You may: create ideas, proposals, and tasks via Fennec MCP tools. You may: spawn sub-agents for task execution. You may: analyze code, run commands, make changes. Confirm significant actions before proceeding."

## T4. Mode Toggle UI

Button in chat header area. Shows current mode with visual indicator (teal for planning, red for execution). Confirmation dialog when switching to execution mode ("This will allow the AI to create tasks and modify code. Proceed?").

## T5. Mode Enforcement

Backend validates mode before allowing entity creation. If agent tries to call `fennec_create_task` in planning mode, return an error message explaining the restriction.

## T6. Verification

- Planning mode prevents task creation
- Execution mode allows it
- Mode toggle works
- System prompts correctly injected
- Mode persists across thread sessions

## Estimate

8 hours (1 day)
