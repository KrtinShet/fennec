# E26-S01: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Skills can be created, read, updated, and deleted per workspace

- [ ] Creating a skill with name, type, content, and scope succeeds and returns the new skill
- [ ] Listing skills for a workspace returns all skills with correct fields
- [ ] Updating a skill's content, type, or enabled status persists correctly
- [ ] Deleting a skill removes it from subsequent list responses

### AC2: Project-level skills can override workspace skills

- [ ] A project_skill linked to a workspace_skill provides a content override
- [ ] Project skills without a workspace link act as project-only skills
- [ ] Enabling/disabling at the project level overrides the workspace setting

### AC3: Effective skills merge workspace and project level correctly

- [ ] `getEffectiveSkills` returns workspace skills when no project overrides exist
- [ ] Project overrides replace workspace skill content where linked
- [ ] Disabled skills (at either level) are excluded from effective results
- [ ] Results are sorted by priority (lowest number = highest priority)
