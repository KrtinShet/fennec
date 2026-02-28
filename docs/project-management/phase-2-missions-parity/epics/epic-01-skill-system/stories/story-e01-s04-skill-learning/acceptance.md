# E01-S04 Acceptance Criteria

- [ ] Completed tasks without skills trigger skill extraction analysis
- [ ] Proposed skills are created in draft status for human review
- [ ] Skills have effectiveness scores updated after each invocation
- [ ] Low-effectiveness skills are auto-disabled
- [ ] Skills can be approved/rejected via API and MCP
- [ ] Skill versioning tracks refinements over time
- [ ] `skill.proposed` and `skill.refined` events emitted on EventBus

## Verification Notes

- Complete a task manually, verify skill proposal is generated
- Run multiple invocations of a skill, verify effectiveness score changes
- Approve a proposed skill and verify it appears in active skill list
