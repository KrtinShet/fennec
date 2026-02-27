# E07-S03 Tasks — Agent Lifecycle Controls

## T1. Kill Button [x]

"Stop Agent" button appears during execution. Calls `DELETE /api/agents/:id` to kill the agent. Shows confirmation dialog. After kill, add "Agent stopped by user" message to chat.

## T2. Restart [x]

After agent completes or is killed, show "Restart" button. Spawns a new agent with the same task context + previous execution summary. Uses `--resume` if session is still valid, otherwise fresh spawn with context.

## T3. Stuck Detection [x]

Poll agent activity state (active/idle/stuck) using `GET /api/agents/:id` or WebSocket events. When agent is stuck (no output for `stuckTimeout` duration), show warning in chat: "Agent appears stuck (no output for 5 minutes)." Offer: [Send nudge] [Kill and retry] [Wait longer].

## T4. Agent Status Indicators [x]

In the chat header area, show current agent state:

- "Agent active" (green pulse)
- "Agent idle" (gray)
- "Agent stuck" (amber warning)
- "Agent completed" (green check)
- "Agent failed" (red x)

Transition animations between states.

## T5. Multi-Agent [x]

If multiple execution agents are running for different tasks in the same thread, show a collapsible "Active Agents" strip. Each agent has its own status indicator and kill button. Output from different agents is tagged with their task.

## T6. Verification [x]

- Kill button stops agent
- Restart spawns new agent with context
- Stuck detection triggers after timeout
- Status indicators show correct state
- Multi-agent strip works

## Estimate

8 hours (1 day)
