# E02-S01 Acceptance Criteria

- [ ] Missions can be created from approved decomposition plans
- [ ] Mission lifecycle: approved → executing → validating → completed (or failed)
- [ ] Tasks dispatch in parallel within milestones, sequentially across milestones
- [ ] Mission progress tracks completed/total tasks and current milestone
- [ ] Pausing a mission stops new task dispatches (running tasks continue to completion)
- [ ] Cancelling a mission kills running agents
- [ ] Mission events are logged to mission_events table
- [ ] All mission lifecycle events emitted on EventBus
- [ ] API returns mission with nested tasks and milestones
- [ ] MCP access works for all mission operations

## Verification Notes

- Create a decomposition → approve → start mission → verify tasks dispatch
- Pause mid-execution and verify no new tasks start
- Resume and verify execution continues
- Check mission_events table for complete audit trail
