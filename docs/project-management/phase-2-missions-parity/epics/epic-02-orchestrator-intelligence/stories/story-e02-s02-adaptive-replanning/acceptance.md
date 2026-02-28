# E02-S02 Acceptance Criteria

- [ ] Task failures trigger LLM-driven decision making (not just blind retry)
- [ ] Orchestrator produces structured decisions: retry, skip, replan, escalate, create_followup
- [ ] All orchestrator decisions are logged to decisions table
- [ ] User can intervene mid-mission to change direction
- [ ] Interventions produce modified task list approved by orchestrator
- [ ] Context from failed tasks is injected into subsequent agent prompts
- [ ] Mission events capture full decision audit trail

## Verification Notes

- Trigger a task failure and verify orchestrator brain is consulted
- Verify decision is logged and applied correctly
- Test intervention flow: pause → intervene → modified tasks → resume
