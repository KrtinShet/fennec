# E20-S01: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Users can create, edit, enable/disable automations

- [ ] Creating an automation via the UI persists it to the database
- [ ] Editing an automation updates the trigger and action configuration
- [ ] Toggling enabled/disabled changes the automation's active state
- [ ] Deleting an automation removes it from the database and UI
- [ ] Automation list shows all automations for the current workspace

### AC2: Cron triggers fire correctly

- [ ] A cron-triggered automation with schedule "0 9 \* \* 1" fires at 9 AM every Monday
- [ ] After firing, `lastRunAt` is updated and `nextRunAt` is recalculated
- [ ] Disabled automations do not fire
- [ ] Multiple automations can fire in the same scheduler cycle

### AC3: Trigger and action configuration is validated

- [ ] Invalid cron expressions are rejected on create/update
- [ ] Missing required action config fields are rejected
- [ ] Trigger type and action type combinations are validated
- [ ] Clear validation error messages are shown in the UI

### AC4: Automation UI is functional

- [ ] List page shows automation name, trigger type, status, and timing info
- [ ] Creation form allows selecting trigger type and configuring it
- [ ] Creation form allows selecting action type and configuring it
- [ ] Detail page shows full automation configuration
