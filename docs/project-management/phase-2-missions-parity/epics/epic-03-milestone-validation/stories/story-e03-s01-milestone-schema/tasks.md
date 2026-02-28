# E03-S01 Task Breakdown

## T1. Milestone State Machine

- [ ] Implement milestone state transitions in MissionEngine:
  - `pending`: Not yet started
  - `executing`: At least one task dispatched
  - `validating`: All tasks complete, validation running
  - `passed`: Validation successful
  - `failed`: Validation found issues
- [ ] Transition guards: can't execute if previous milestone hasn't passed
- [ ] On milestone complete (all tasks done) → auto-transition to `validating`

## T2. Boundary Detection

- [ ] In MissionEngine.tick(): after updating task status, check if all tasks in current milestone are complete
- [ ] If complete: emit `mission.milestone.reached` event
- [ ] Transition milestone to `validating`
- [ ] Block next milestone from starting until validation passes
- [ ] If validation fails: invoke orchestrator brain (E02-S02) for decision

## T3. Milestone Grouping Enhancement

- [ ] Improve decomposer milestone grouping: tasks in same parallelGroup → same milestone
- [ ] Allow manual milestone assignment via API: `PATCH /api/missions/:id/milestones/:idx` with `{ taskIds }`
- [ ] Validate: each task belongs to exactly one milestone
- [ ] Support re-ordering milestones (changes execution order)

## T4. API Endpoints

- [ ] `GET /api/missions/:id/milestones` — List milestones with status
- [ ] `GET /api/missions/:id/milestones/:idx` — Get milestone detail (tasks, validation result)
- [ ] Add milestone data to `GET /api/missions/:id` response

## T5. Tests

- [ ] Unit tests for state machine transitions (valid + invalid)
- [ ] Unit tests for boundary detection logic
- [ ] Integration test: all tasks in milestone complete → milestone transitions to validating
- [ ] Integration test: milestone blocks next milestone until passed

---

Total Estimate: 1-2 days
