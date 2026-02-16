# E28-S04 Acceptance Criteria

## Outcome-Based Criteria

### AC1: GitHub events trigger matching flows

- [ ] A PR open event triggers a flow configured with `pr_opened` event trigger
- [ ] The webhook payload is available as input context to the flow
- [ ] Multiple matching flows all trigger independently

### AC2: Default flow templates are seeded

- [ ] At least 3 flow templates are available when creating a new flow
- [ ] Templates include code review, CI monitor, and sprint analyzer
- [ ] Templates work end-to-end when triggered

### AC3: Non-matching events don't cause errors

- [ ] Events without matching flows process normally
- [ ] Failed flow triggers don't break webhook processing
