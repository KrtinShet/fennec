# E01-S02 Task Breakdown

## T1. Filesystem Scanner

- [ ] Create `apps/daemon/src/services/skill-scanner.ts`
- [ ] Scan project path: `<projectPath>/.fennec/skills/*/SKILL.md`
- [ ] Scan global path: `~/.fennec/skills/*/SKILL.md`
- [ ] Parse each discovered SKILL.md using `parseSkillFile()` from E01-S01
- [ ] Return `DiscoveredSkill[]` with source (project|global) and file path
- [ ] Handle missing directories gracefully (no error if .fennec/skills/ doesn't exist)

## T2. Skill Registry

- [ ] Create `apps/daemon/src/services/skill-registry.ts`
- [ ] `SkillRegistry` class that merges filesystem + DB skills
- [ ] Priority: project-level overrides global when names collide (Factory.ai pattern)
- [ ] DB skills override filesystem skills when names collide (DB is canonical)
- [ ] `getAll(projectId?)`: Returns merged skill list
- [ ] `getByName(name, projectId?)`: Returns single skill with priority resolution
- [ ] `getByTags(tags[], projectId?)`: Returns skills matching any tag
- [ ] `matchForTask(taskDescription, projectId?)`: Returns skills relevant to a task (tag + keyword matching)

## T3. Project Scan Integration

- [ ] Extend project scanner to discover skills in project path
- [ ] On `POST /api/projects/:id/scan`, also scan for skills
- [ ] Auto-sync discovered skills to DB (upsert by name + projectId)
- [ ] Emit `skill.discovered` event on EventBus

## T4. Registry Wiring

- [ ] Instantiate SkillRegistry in daemon server.ts
- [ ] Inject into ContextBuilder (will be used in E01-S03)
- [ ] Add `GET /api/projects/:id/skills` — Skills available for a project (merged view)
- [ ] Wire to MCP: `fennec_execute` → `skills.discover(projectId)`, `skills.match(taskDescription)`

## T5. Tests

- [ ] Unit tests for skill scanner (mock filesystem)
- [ ] Unit tests for registry merge logic (project > global, DB > filesystem)
- [ ] Unit tests for `matchForTask` relevance scoring
- [ ] Integration test: scan project → discover skills → list via API

---

Total Estimate: 2 days
