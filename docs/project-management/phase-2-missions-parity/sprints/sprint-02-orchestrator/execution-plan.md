# SPR-02 Execution Plan

## Week 3 Day 1-2 (Parallel Track A + B)

**Track A: Skill Injection (E01-S03)**
- [ ] ContextBuilder integration with SkillRegistry
- [ ] Auto-invocation logic (relevance scoring)
- [ ] Invocation tracking
- [ ] Skill composition

**Track B: Milestone Schema (E03-S01)**
- [ ] Milestone state machine implementation
- [ ] Boundary detection in MissionEngine tick()
- [ ] Milestone grouping from decomposition plan
- [ ] API endpoints for milestone status

## Week 3 Day 3-5 (Adaptive Replanning — E02-S02)

- [ ] Orchestrator brain service (claude --print, structured output)
- [ ] Failure recovery logic (retry, skip, replan, escalate, create_followup)
- [ ] User intervention handler
- [ ] Mid-mission context injection (system notifications pattern)
- [ ] Tests

## Week 4 Day 1-2 (Follow-Up Tasks — E02-S03)

- [ ] Follow-up task factory (create + insert into milestone)
- [ ] Dependency graph updates
- [ ] Scope tracking (original vs follow-up)
- [ ] Integration with orchestrator brain

## Week 4 Day 3-5 (Validation Runner — E03-S02)

- [ ] ValidationRunner service
- [ ] Worktree merge strategy
- [ ] Build + test execution on merged result
- [ ] Result reporting + milestone state update
- [ ] Cleanup
- [ ] Tests

## Sprint Cadence

- Daily: verify builds, track blockers
- Mid-sprint: verify skill injection works in actual task execution
- Sprint demo: mission with milestone validation + orchestrator recovering from task failure
