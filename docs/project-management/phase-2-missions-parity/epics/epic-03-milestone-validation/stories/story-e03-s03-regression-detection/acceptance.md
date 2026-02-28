# E03-S03 Acceptance Criteria

- [ ] Test output is parsed into structured results (name, status, error)
- [ ] Test results are stored per milestone for comparison
- [ ] Regressions detected: tests passing in milestone N that fail in milestone N+1
- [ ] Regression report includes affected test names, errors, and likely affected files
- [ ] `mission.regression.detected` event emitted
- [ ] Agent-assisted analysis provides root cause suggestions

## Verification Notes

- Run validation with known test regressions, verify report accuracy
- Compare results across two milestones, verify diff is correct
