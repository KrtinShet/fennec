# SPR-01 Execution Plan

## Week 1 Day 1-2 (Parallel Track A + B)

**Track A: Skill Schema (E01-S01 T1-T3)**
- [ ] Define SKILL.md format + Zod schema
- [ ] Add skills + skill_invocations tables to DB schema
- [ ] Create SkillService + SkillStore

**Track B: Role Definitions (E05-S01 T1-T3)**
- [ ] Define role types + RoleConfig
- [ ] Set default role→model mapping
- [ ] Add roleConfig to projects table

## Week 1 Day 3-5 (Parallel Track C + D)

**Track C: Skill Discovery (E01-S02)**
- [ ] Skill filesystem scanner
- [ ] SkillRegistry (merge filesystem + DB)
- [ ] Project scan integration
- [ ] API routes + MCP wiring

**Track D: Model Router (E05-S02)**
- [ ] ModelRouter service (resolve with merge chain)
- [ ] TaskExecutor integration
- [ ] Agent plugin model selection support

**Shared: Skill API Routes (E01-S01 T4-T5)**
- [ ] CRUD routes for skills
- [ ] MCP access
- [ ] Tests for both tracks

## Week 2 Day 1-3 (Mission Engine Core — E02-S01 T1-T4)

- [ ] missions + mission_milestones + mission_events tables
- [ ] MissionStore with all operations
- [ ] MissionEngine service: start, pause, resume, cancel
- [ ] Tick loop: dispatch tasks, check milestones
- [ ] Milestone boundary detection

## Week 2 Day 4-5 (Mission Engine Integration — E02-S01 T5-T8)

- [ ] Integration with decompose→approve flow
- [ ] API routes for mission CRUD + control
- [ ] EventBus integration (all mission lifecycle events)
- [ ] MCP wiring
- [ ] Tests

## Sprint Cadence

- Daily: track blockers, verify builds pass after each track
- Mid-sprint (end of Week 1): verify skill system + role routing work end-to-end
- Sprint demo: decompose → approve → mission created → tasks dispatch in milestone order
