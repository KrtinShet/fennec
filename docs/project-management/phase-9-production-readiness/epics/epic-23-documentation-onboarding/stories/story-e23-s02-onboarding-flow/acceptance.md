# E23-S02: Acceptance Criteria

## Outcome-Based Criteria

### AC1: New users see onboarding wizard

- [ ] First-time users are presented with the onboarding wizard after signup
- [ ] Returning users who completed onboarding do not see the wizard
- [ ] Users who dismissed the wizard do not see it again

### AC2: Wizard steps complete successfully

- [ ] Step 1 creates a workspace with the specified name and color
- [ ] Step 2 connects GitHub or can be skipped
- [ ] Step 3 creates a project linked to a repository (or standalone)
- [ ] Step 4 creates a thread and sends the first message
- [ ] After completion, user is navigated to their new thread

### AC3: Skip and dismiss work correctly

- [ ] Every step can be individually skipped
- [ ] Wizard can be dismissed entirely at any point
- [ ] Dismissed state persists across sessions
- [ ] "Resume onboarding" option is available in settings

### AC4: Workspace is fully configured after wizard

- [ ] Completed wizard results in a workspace with project and optional GitHub connection
- [ ] All created resources (workspace, project, thread) are accessible from the main UI
- [ ] Onboarding completion is recorded in the database
