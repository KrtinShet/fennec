# E01-S04 Task Breakdown

## T1. Skill Extraction Service

- [x] Create `apps/daemon/src/services/skill-extractor.ts`
- [x] Listen for `task.completed` events where task had no matching skills
- [x] Analyze task description + agent output to identify reusable patterns
- [x] Use agent (claude --print) to generate SKILL.md content from successful task patterns
- [x] Create `proposed_skills` with status=draft (not auto-activated)
- [x] Emit `skill.proposed` event on EventBus

## T2. Skill Effectiveness Scoring

- [x] Add `effectiveness` field to skills table (float, 0-1, default 0.5)
- [x] After each invocation: if task succeeded, increase score; if failed, decrease
- [x] Exponential moving average: `new = 0.7 * old + 0.3 * outcome`
- [x] Skills below 0.2 effectiveness are auto-disabled (autoInvocable=false)
- [x] Skills above 0.8 are flagged as "proven" for higher match weight

## T3. Skill Refinement

- [x] When a skill-assisted task fails, analyze the failure
- [x] Use agent to suggest skill modifications (add constraints, fix instructions)
- [x] Create skill version (increment version field, store previous in skill history)
- [x] Emit `skill.refined` event

## T4. Approval Flow

- [x] `GET /api/skills/proposed` — List proposed (draft) skills
- [x] `POST /api/skills/:id/approve` — Activate proposed skill
- [x] `POST /api/skills/:id/reject` — Delete proposed skill with reason
- [x] Wire to MCP: `skills.proposed()`, `skills.approve(id)`, `skills.reject(id, reason)`

## T5. Tests

- [x] Unit tests for effectiveness scoring (EMA calculation)
- [x] Unit tests for auto-disable at threshold
- [x] Integration test: complete task → skill proposed → approve → skill active
- [x] Integration test: skill effectiveness drops below threshold → auto-disabled

---

Total Estimate: 2-3 days
