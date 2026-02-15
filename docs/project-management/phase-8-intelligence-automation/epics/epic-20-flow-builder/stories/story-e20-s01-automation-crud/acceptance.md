# E20-S01: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Users can create, edit, enable/disable automations

- [x] Creating an automation via the UI persists it to the database
- [x] Editing an automation updates the trigger and action configuration
- [x] Toggling enabled/disabled changes the automation's active state
- [x] Deleting an automation removes it from the database and UI
- [x] Automation list shows all automations for the current workspace

### AC2: Cron triggers fire correctly

- [x] A cron-triggered automation with schedule "0 9 \* \* 1" fires at 9 AM every Monday
- [x] After firing, `lastRunAt` is updated and `nextRunAt` is recalculated
- [x] Disabled automations do not fire
- [x] Multiple automations can fire in the same scheduler cycle

### AC3: Trigger and action configuration is validated

- [x] Invalid cron expressions are rejected on create/update
- [x] Missing required action config fields are rejected
- [x] Trigger type and action type combinations are validated
- [x] Clear validation error messages are shown in the UI

### AC4: Automation UI is functional

- [x] List page shows automation name, trigger type, status, and timing info
- [x] Creation form allows selecting trigger type and configuring it
- [x] Creation form allows selecting action type and configuring it
- [x] Detail page shows full automation configuration
