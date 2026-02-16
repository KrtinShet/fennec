# E30-S01 Task Breakdown

## T1: Test Infrastructure

- [ ] Create mock agent execution helpers in `e2e/helpers/` — intercept daemon spawn, return predetermined outputs
- [ ] Add test fixtures: workspace, project, thread, task, sprint, skills, personas
- [ ] Set up test database seeding for E2E runs
- [ ] Configure Playwright for async agent testing (polling, generous timeouts)

## T2: Intelligence Loop Tests

- [ ] Test: agent receives context-compiled system prompt with workspace skills and project context
- [ ] Test: agent creates tasks via fennec_create_task MCP tool → tasks appear in sprint
- [ ] Test: task completes → dependent tasks unblock → cascade
- [ ] Test: task fails (max retries) → marked failed → error in thread → siblings not blocked
- [ ] Test: all sprint tasks done → sprint auto-completes → summary message in thread

## T3: CLI & Harness Tests

- [ ] Test: `fennec harness list` shows correct detection results
- [ ] Test: `fennec launch claude --thread <id>` (with mocked Claude binary) — lock acquired, context loaded, lock released after exit
- [ ] Test: harness selector shows all 5 harnesses with correct naming

## T4: Skills & Knowledge Tests

- [ ] Test: create skill → skill appears in workspace skills list
- [ ] Test: skill injects into agent system prompt during task execution
- [ ] Test: knowledge document upload → content available to agents

## T5: Flow & Integration Tests

- [ ] Test: trigger flow manually → nodes execute in order → result recorded
- [ ] Test: cron automation fires at scheduled time
- [ ] Test: GitHub PR event → matching flow triggers
- [ ] Test: Slack notification sent on task completion (with mocked Slack API)

## T6: Persona & Template Tests

- [ ] Test: create persona → persona selectable in thread creation
- [ ] Test: create workspace from template → skills, flows, personas seeded
- [ ] Test: workspace from scratch → empty but functional

## T7: CI Integration

- [ ] Add E2E test suite to CI pipeline (GitHub Actions)
- [ ] Configure test parallelization for speed
- [ ] Add retry logic for flaky tests (max 2 retries)

---

Total Estimate: 3 days
