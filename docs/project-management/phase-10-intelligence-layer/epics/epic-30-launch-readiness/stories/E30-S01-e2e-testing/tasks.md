# E30-S01 Task Breakdown

## T1: Test Infrastructure

- [x] Create mock agent execution helpers in `e2e/helpers/` — intercept daemon spawn, return predetermined outputs
- [x] Add test fixtures: workspace, project, thread, task, sprint, skills, personas
- [x] Set up test database seeding for E2E runs
- [x] Configure Playwright for async agent testing (polling, generous timeouts)

## T2: Intelligence Loop Tests

- [x] Test: agent receives context-compiled system prompt with workspace skills and project context
- [x] Test: agent creates tasks via fennec_create_task MCP tool → tasks appear in sprint
- [x] Test: task completes → dependent tasks unblock → cascade
- [x] Test: task fails (max retries) → marked failed → error in thread → siblings not blocked
- [x] Test: all sprint tasks done → sprint auto-completes → summary message in thread

## T3: CLI & Harness Tests

- [x] Test: `fennec harness list` shows correct detection results
- [x] Test: `fennec launch claude --thread <id>` (with mocked Claude binary) — lock acquired, context loaded, lock released after exit
- [x] Test: harness selector shows all 5 harnesses with correct naming

## T4: Skills & Knowledge Tests

- [x] Test: create skill → skill appears in workspace skills list
- [x] Test: skill injects into agent system prompt during task execution
- [x] Test: knowledge document upload → content available to agents

## T5: Flow & Integration Tests

- [x] Test: trigger flow manually → nodes execute in order → result recorded
- [x] Test: cron automation fires at scheduled time
- [x] Test: GitHub PR event → matching flow triggers
- [x] Test: Slack notification sent on task completion (with mocked Slack API)

## T6: Persona & Template Tests

- [x] Test: create persona → persona selectable in thread creation
- [x] Test: create workspace from template → skills, flows, personas seeded
- [x] Test: workspace from scratch → empty but functional

## T7: CI Integration

- [x] Add E2E test suite to CI pipeline (GitHub Actions)
- [x] Configure test parallelization for speed
- [x] Add retry logic for flaky tests (max 2 retries)

---

Total Estimate: 3 days
