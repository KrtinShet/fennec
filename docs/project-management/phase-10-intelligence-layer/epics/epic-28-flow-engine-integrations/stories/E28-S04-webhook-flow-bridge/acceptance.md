# E28-S04 Acceptance Criteria

## Outcome-Based Criteria

### AC1: GitHub events trigger matching flows

- [x] A PR open event triggers a flow configured with `pr_opened` event trigger
- [x] The webhook payload is available as input context to the flow
- [x] Multiple matching flows all trigger independently

### AC2: Default flow templates are seeded

- [x] At least 3 flow templates are available when creating a new flow
- [x] Templates include code review, CI monitor, and sprint analyzer
- [x] Templates work end-to-end when triggered

### AC3: Non-matching events don't cause errors

- [x] Events without matching flows process normally
- [x] Failed flow triggers don't break webhook processing
