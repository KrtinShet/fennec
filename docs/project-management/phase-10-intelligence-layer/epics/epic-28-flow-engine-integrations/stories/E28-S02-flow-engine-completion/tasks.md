# E28-S02 Task Breakdown

## T1: Implement ai_step Node

- [ ] Add `ai_step` handler in `apps/api/src/services/flow-engine.ts:dispatchAction()`
- [ ] Node config: `{ model, systemPrompt, userPrompt, outputFormat }` from node data
- [ ] Invoke Anthropic API (or configured model) with the prompts
- [ ] Return LLM response as step output for downstream nodes
- [ ] Support variable interpolation in prompts: `{{previousStep.output.field}}`

## T2: Wire Approval Gate

- [ ] Modify `approval_gate` handler to create a `flow_approval` record with status "pending"
- [ ] Set flow run status to `pending_approval` instead of just returning `{ paused: true }`
- [ ] Store the paused node ID and run state in the flow_run record
- [ ] Modify `POST /flow-approvals/:id/approve` to resume flow execution from the paused node
- [ ] Modify `POST /flow-approvals/:id/reject` to fail the flow run with rejection reason

## T3: Wire Cron Scheduler

- [ ] Fix `processDueAutomations()` in flow service to actually trigger flow execution (not just update timestamps)
- [ ] After marking automation as executed, call `triggerFlowRun()` with the automation's flow ID
- [ ] Implement cron expression parsing for `nextRunAt` recalculation (use `cron-parser` or similar library)
- [ ] Add a periodic scheduler (setInterval or better: node-cron) that calls `processDueAutomations()` at 1-minute intervals

## T4: Wire run_task Node

- [ ] Modify `run_task` handler to dispatch the created task to the queue processor (transition to "queued")
- [ ] Include flow run context in task metadata so completion can be traced back to the flow
- [ ] After task completes, resume flow execution from the next node

## T5: Variable Interpolation

- [ ] Implement template resolver: scan node data for `{{stepId.output.path}}` patterns
- [ ] Replace with actual values from prior step outputs stored in `flow_run_step` records
- [ ] Support nested paths: `{{step1.output.data.items[0].name}}`

## T6: Testing

- [ ] Test ai_step: flow with LLM node → returns structured output
- [ ] Test approval gate: flow pauses → approval → flow resumes
- [ ] Test cron: automation due → flow triggers automatically
- [ ] Test run_task: task created and dispatched, flow resumes on completion

---

Total Estimate: 3 days
