# E04-S02 Task Breakdown

## T1. Agent Stream Component

- [x] Create `apps/web/src/components/views/missions/agent-stream.tsx`
- [x] Subscribe to agent session via WebSocket (filter by taskId)
- [x] Display ParsedMessage stream: assistant text, tool_use, tool_result
- [x] Auto-scroll to latest output
- [x] Collapsible tool call groups (batch related tool calls)

## T2. Task Agent Panel

- [x] Create `apps/web/src/components/views/missions/task-agent-panel.tsx`
- [x] Side panel (or expandable section) within mission detail
- [x] Click on a running task → shows its agent's live output
- [x] Shows: agent status (active/idle/stuck), elapsed time, token count
- [x] If task completed: shows final output summary + files changed

## T3. Activity Indicators

- [x] Per-task activity badge in milestone timeline: running (pulsing), completed (check), failed (x), waiting (clock)
- [x] Agent activity: "thinking" vs "executing tool" vs "idle" state display
- [x] Show current tool name when agent is executing a tool
- [x] Token counter (running total from cost tracking)

## T4. Multi-Agent Overview

- [x] When multiple agents are running in parallel (same milestone):
  - Show split view or tabbed view of agent outputs
  - Overview bar: N agents running, N completed, N remaining
- [x] Quick-switch between active agent streams

## T5. Tests

- [x] Component test: agent-stream renders ParsedMessage[] correctly
- [x] Component test: activity indicators show correct states

---

Total Estimate: 2-3 days
