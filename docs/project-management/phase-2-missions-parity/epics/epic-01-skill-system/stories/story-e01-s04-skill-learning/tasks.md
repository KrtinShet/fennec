# E01-S04 Task Breakdown

## T1. Skill Extraction Service

- [ ] Create `apps/daemon/src/services/skill-extractor.ts`
- [ ] Listen for `task.completed` events where task had no matching skills
- [ ] Analyze task description + agent output to identify reusable patterns
- [ ] Use agent (claude --print) to generate SKILL.md content from successful task patterns
- [ ] Create `proposed_skills` with status=draft (not auto-activated)
- [ ] Emit `skill.proposed` event on EventBus

## T2. Skill Effectiveness Scoring

- [ ] Add `effectiveness` field to skills table (float, 0-1, default 0.5)
- [ ] After each invocation: if task succeeded, increase score; if failed, decrease
- [ ] Exponential moving average: `new = 0.7 * old + 0.3 * outcome`
- [ ] Skills below 0.2 effectiveness are auto-disabled (autoInvocable=false)
- [ ] Skills above 0.8 are flagged as "proven" for higher match weight

## T3. Skill Refinement

- [ ] When a skill-assisted task fails, analyze the failure
- [ ] Use agent to suggest skill modifications (add constraints, fix instructions)
- [ ] Create skill version (increment version field, store previous in skill history)
- [ ] Emit `skill.refined` event

## T4. Approval Flow

- [ ] `GET /api/skills/proposed` — List proposed (draft) skills
- [ ] `POST /api/skills/:id/approve` — Activate proposed skill
- [ ] `POST /api/skills/:id/reject` — Delete proposed skill with reason
- [ ] Wire to MCP: `skills.proposed()`, `skills.approve(id)`, `skills.reject(id, reason)`

## T5. Tests

- [ ] Unit tests for effectiveness scoring (EMA calculation)
- [ ] Unit tests for auto-disable at threshold
- [ ] Integration test: complete task → skill proposed → approve → skill active
- [ ] Integration test: skill effectiveness drops below threshold → auto-disabled

---

Total Estimate: 2-3 days
