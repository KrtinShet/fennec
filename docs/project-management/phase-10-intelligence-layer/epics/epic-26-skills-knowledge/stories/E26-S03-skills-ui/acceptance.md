# E26-S03: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Skills tab in settings shows all workspace skills

- [ ] Skills tab is visible in workspace settings
- [ ] All existing skills are listed with name, type badge, scope, and enabled state
- [ ] Empty state shows helpful message and link to templates

### AC2: Users can create, edit, delete, and reorder skills

- [ ] Creating a skill via the editor dialog adds it to the list
- [ ] Editing a skill updates its content and metadata
- [ ] Deleting a skill with confirmation removes it from the list
- [ ] Reordering skills updates their priority values

### AC3: Skill templates provide quick-start options

- [ ] Template gallery shows 5-10 pre-built skill templates
- [ ] Clicking a template creates the skill with one click
- [ ] Templates cover common conventions (commit messages, testing, error handling)

### AC4: Enabled/disabled toggle works

- [ ] Toggling a skill's enabled state persists immediately
- [ ] Disabled skills are visually dimmed in the list
- [ ] Disabled skills are excluded from agent injection (verified via API)
