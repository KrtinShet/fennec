# E01-S01 Acceptance Criteria

- [ ] SKILL.md files with YAML frontmatter can be parsed into structured TypeScript objects
- [ ] Skills can be stored in and retrieved from the database (CRUD)
- [ ] Skills can be filtered by project, tags, and scope
- [ ] Skill invocations are tracked (which skill was used, when, for what task)
- [ ] API endpoints return correct responses for all CRUD operations
- [ ] MCP access works via fennec_execute (skills.list, skills.create, etc.)
- [ ] Invalid skill files produce clear validation errors
- [ ] Global skills (projectId=null) are returned for all projects

## Verification Notes

- Hit all API endpoints with curl and verify responses
- Create a skill via MCP and verify it persists
- Parse example SKILL.md files and verify structured output
