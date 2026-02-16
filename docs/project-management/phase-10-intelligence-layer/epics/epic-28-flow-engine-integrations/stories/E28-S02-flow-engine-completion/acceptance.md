# E28-S02 Acceptance Criteria

## Outcome-Based Criteria

### AC1: ai_step nodes invoke an LLM and return results

- [ ] A flow with an ai_step node successfully calls the Anthropic API
- [ ] The LLM's response is stored as the step output
- [ ] Downstream nodes can reference the ai_step output via variable interpolation

### AC2: Approval gates pause and resume flows

- [ ] When a flow hits an approval_gate, it creates a flow_approval record and pauses
- [ ] Approving the approval resumes the flow from where it left off
- [ ] Rejecting fails the flow run with the rejection reason

### AC3: Cron triggers actually fire flows

- [ ] An automation with a cron schedule fires at the correct time
- [ ] The flow runs to completion and records the result
- [ ] `nextRunAt` is recalculated for the next scheduled run

### AC4: run_task nodes dispatch tasks to the queue

- [ ] A flow with a run_task node creates a task and queues it for execution
- [ ] Task completion information is available to downstream flow nodes
