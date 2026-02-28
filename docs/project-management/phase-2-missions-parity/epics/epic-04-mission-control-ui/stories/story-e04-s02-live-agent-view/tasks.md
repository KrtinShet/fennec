# E04-S02 Task Breakdown

## T1. Agent Stream Component

- [ ] Create `apps/web/src/components/views/missions/agent-stream.tsx`
- [ ] Subscribe to agent session via WebSocket (filter by taskId)
- [ ] Display ParsedMessage stream: assistant text, tool_use, tool_result
- [ ] Auto-scroll to latest output
- [ ] Collapsible tool call groups (batch related tool calls)

## T2. Task Agent Panel

- [ ] Create `apps/web/src/components/views/missions/task-agent-panel.tsx`
- [ ] Side panel (or expandable section) within mission detail
- [ ] Click on a running task → shows its agent's live output
- [ ] Shows: agent status (active/idle/stuck), elapsed time, token count
- [ ] If task completed: shows final output summary + files changed

## T3. Activity Indicators

- [ ] Per-task activity badge in milestone timeline: running (pulsing), completed (check), failed (x), waiting (clock)
- [ ] Agent activity: "thinking" vs "executing tool" vs "idle" state display
- [ ] Show current tool name when agent is executing a tool
- [ ] Token counter (running total from cost tracking)

## T4. Multi-Agent Overview

- [ ] When multiple agents are running in parallel (same milestone):
  - Show split view or tabbed view of agent outputs
  - Overview bar: N agents running, N completed, N remaining
- [ ] Quick-switch between active agent streams

## T5. Tests

- [ ] Component test: agent-stream renders ParsedMessage[] correctly
- [ ] Component test: activity indicators show correct states

---

Total Estimate: 2-3 days
