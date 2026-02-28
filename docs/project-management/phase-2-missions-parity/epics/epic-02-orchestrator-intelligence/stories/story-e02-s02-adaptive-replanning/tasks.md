# E02-S02 Task Breakdown

## T1. Orchestrator LLM Decision Service

- [ ] Create `apps/daemon/src/services/orchestrator-brain.ts`
- [ ] Uses `claude --print` (not full agent spawn — single-turn reasoning)
- [ ] Input: mission state (tasks, milestones, failures, user intent), available skills
- [ ] Output: structured JSON decision: `{action: "retry"|"skip"|"replan"|"escalate"|"pause", reason, modifiedTasks?[]}`
- [ ] Zod schema for decision output validation
- [ ] Use orchestrator model from role config (default: most capable model)

## T2. Failure Recovery Logic

- [ ] On `task.failed`: invoke orchestrator brain with failure context
- [ ] Possible decisions:
  - `retry`: Re-execute same task (already exists, limit to MAX_ATTEMPTS)
  - `skip`: Mark task as skipped, continue mission (non-blocking dependency)
  - `replan`: Modify remaining task descriptions based on what was learned
  - `escalate`: Pause mission, notify user via desktop notification
  - `create_followup`: Create new fix task and insert into current milestone
- [ ] Log decision to `decisions` table and `mission_events`

## T3. User Intervention Handler

- [ ] `POST /api/missions/:id/intervene` with `{ type: "direction_change"|"add_scope"|"remove_scope"|"reprioritize", description }`
- [ ] Invoke orchestrator brain with intervention context
- [ ] Brain produces modified task list (new tasks, removed tasks, reordered milestones)
- [ ] Apply changes: create/update/delete tasks, update milestone assignments
- [ ] Log intervention and decision

## T4. Mid-Mission Context Injection (System Notifications Pattern)

- [ ] When orchestrator makes a decision, inject guidance into next agent's system prompt
- [ ] Example: if task A failed due to missing API, inject "Task A failed because API X doesn't exist. You may need to create it first." into task B's context
- [ ] Store injection messages in mission_events as type "context_injection"
- [ ] ContextBuilder reads recent mission_events for contextual guidance

## T5. Tests

- [ ] Unit tests for orchestrator brain (mock LLM, verify structured output parsing)
- [ ] Unit tests for each failure recovery path
- [ ] Integration test: task fails → brain decides retry → succeeds on retry
- [ ] Integration test: user intervenes with scope change → tasks modified

---

Total Estimate: 3 days
