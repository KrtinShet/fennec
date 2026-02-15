# E23-S02: Acceptance Criteria

## Outcome-Based Criteria

### AC1: New users see onboarding wizard

- [x] First-time users are presented with the onboarding wizard after signup
- [x] Returning users who completed onboarding do not see the wizard
- [x] Users who dismissed the wizard do not see it again

### AC2: Wizard steps complete successfully

- [x] Step 1 creates a workspace with the specified name and color
- [x] Step 2 connects GitHub or can be skipped
- [x] Step 3 creates a project linked to a repository (or standalone)
- [x] Step 4 creates a thread and sends the first message
- [x] After completion, user is navigated to their new thread

### AC3: Skip and dismiss work correctly

- [x] Every step can be individually skipped
- [x] Wizard can be dismissed entirely at any point
- [x] Dismissed state persists across sessions
- [x] "Resume onboarding" option is available in settings

### AC4: Workspace is fully configured after wizard

- [x] Completed wizard results in a workspace with project and optional GitHub connection
- [x] All created resources (workspace, project, thread) are accessible from the main UI
- [x] Onboarding completion is recorded in the database
