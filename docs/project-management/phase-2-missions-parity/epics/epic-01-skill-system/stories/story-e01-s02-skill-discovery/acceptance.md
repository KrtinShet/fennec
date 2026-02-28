# E01-S02 Acceptance Criteria

- [ ] Skills in `<project>/.fennec/skills/*/SKILL.md` are auto-discovered during project scan
- [ ] Skills in `~/.fennec/skills/*/SKILL.md` are discovered as global skills
- [ ] Project-level skills override global skills when names collide
- [ ] SkillRegistry returns merged view of filesystem + DB skills
- [ ] `matchForTask()` returns relevant skills for a given task description
- [ ] Discovered skills are persisted to DB with correct projectId
- [ ] `skill.discovered` event emitted on EventBus when new skills found
- [ ] API returns merged skill list per project

## Verification Notes

- Create test skill files in a project's `.fennec/skills/` directory
- Trigger project scan and verify skills appear in API response
- Test name collision resolution (project > global, DB > filesystem)
