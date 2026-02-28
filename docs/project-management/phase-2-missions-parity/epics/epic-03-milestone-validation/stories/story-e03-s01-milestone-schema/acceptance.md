# E03-S01 Acceptance Criteria

- [ ] Milestones have proper state machine: pending → executing → validating → passed | failed
- [ ] Next milestone is blocked until current milestone validates
- [ ] `mission.milestone.reached` event emitted when all tasks in milestone complete
- [ ] Milestones visible in API responses with task assignments
- [ ] Milestone re-ordering changes execution sequence

## Verification Notes

- Start a mission and verify milestones progress sequentially
- Check that tasks in milestone 2 don't start until milestone 1 passes
