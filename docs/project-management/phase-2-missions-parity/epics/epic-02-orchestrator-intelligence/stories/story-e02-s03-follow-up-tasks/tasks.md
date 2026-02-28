# E02-S03 Task Breakdown

## T1. Follow-Up Task Factory

- [ ] Add method to MissionEngine: `createFollowUpTask(missionId, { title, description, priority, fileScope, insertAt: "current_milestone"|"new_milestone"|"end" })`
- [ ] Create task in DB with reference to original mission
- [ ] Add to task group associated with mission
- [ ] Update milestone assignments based on insertAt strategy
- [ ] Create dependency links (follow-up depends on failed task if it's a fix)

## T2. Dependency Graph Updates

- [ ] When inserting follow-up tasks, recalculate dependency graph
- [ ] Existing tasks that depended on the failed task now depend on the follow-up
- [ ] Prevent cycles (follow-up task can't depend on tasks that depend on it)
- [ ] Update mission progress (totalTasks increases)
- [ ] Emit `mission.task.added` event

## T3. Scope Tracking

- [ ] Add `source` field to tasks: "original"|"follow_up"|"intervention"
- [ ] Mission progress tracks: `{ originalTasks, followUpTasks, completedOriginal, completedFollowUp }`
- [ ] API response includes scope breakdown
- [ ] MCP provides scope summary via missions.get()

## T4. Orchestrator Brain Integration

- [ ] When brain decision is `create_followup`, extract task details from decision
- [ ] Brain provides: title, description, priority, suggested fileScope, insertAt
- [ ] Validate file scope doesn't overlap with running tasks
- [ ] If overlap detected, queue follow-up for next milestone instead

## T5. Tests

- [ ] Unit test: create follow-up task → inserted into correct milestone
- [ ] Unit test: dependency graph updated correctly
- [ ] Unit test: scope tracking reflects added tasks
- [ ] Integration test: task fails → brain creates follow-up → follow-up executes → mission continues

---

Total Estimate: 2 days
