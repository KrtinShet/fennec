# SPR-02 Execution Plan

## Week 3 Day 1-2 (Parallel Track A + B)

**Track A: Skill Injection (E01-S03)**
- [x] ContextBuilder integration with SkillRegistry
- [x] Auto-invocation logic (relevance scoring)
- [x] Invocation tracking
- [x] Skill composition

**Track B: Milestone Schema (E03-S01)**
- [x] Milestone state machine implementation
- [x] Boundary detection in MissionEngine tick()
- [x] Milestone grouping from decomposition plan
- [x] API endpoints for milestone status

## Week 3 Day 3-5 (Adaptive Replanning — E02-S02)

- [x] Orchestrator brain service (claude --print, structured output)
- [x] Failure recovery logic (retry, skip, replan, escalate, create_followup)
- [x] User intervention handler
- [x] Mid-mission context injection (system notifications pattern)
- [x] Tests

## Week 4 Day 1-2 (Follow-Up Tasks — E02-S03)

- [x] Follow-up task factory (create + insert into milestone)
- [x] Dependency graph updates
- [x] Scope tracking (original vs follow-up)
- [x] Integration with orchestrator brain

## Week 4 Day 3-5 (Validation Runner — E03-S02)

- [x] ValidationRunner service
- [x] Worktree merge strategy
- [x] Build + test execution on merged result
- [x] Result reporting + milestone state update
- [x] Cleanup
- [x] Tests

## Sprint Cadence

- Daily: verify builds, track blockers
- Mid-sprint: verify skill injection works in actual task execution
- Sprint demo: mission with milestone validation + orchestrator recovering from task failure
