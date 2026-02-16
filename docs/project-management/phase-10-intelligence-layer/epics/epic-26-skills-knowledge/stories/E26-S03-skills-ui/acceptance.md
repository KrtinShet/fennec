# E26-S03: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Skills tab in settings shows all workspace skills

- [x] Skills tab is visible in workspace settings
- [x] All existing skills are listed with name, type badge, scope, and enabled state
- [x] Empty state shows helpful message and link to templates

### AC2: Users can create, edit, delete, and reorder skills

- [x] Creating a skill via the editor dialog adds it to the list
- [x] Editing a skill updates its content and metadata
- [x] Deleting a skill with confirmation removes it from the list
- [x] Reordering skills updates their priority values

### AC3: Skill templates provide quick-start options

- [x] Template gallery shows 5-10 pre-built skill templates
- [x] Clicking a template creates the skill with one click
- [x] Templates cover common conventions (commit messages, testing, error handling)

### AC4: Enabled/disabled toggle works

- [x] Toggling a skill's enabled state persists immediately
- [x] Disabled skills are visually dimmed in the list
- [x] Disabled skills are excluded from agent injection (verified via API)
