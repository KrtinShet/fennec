# E34-S02 Acceptance Criteria

## Functional Acceptance

### Billing Queries Use Correct DB Path

- **Scenario**: Billing service queries database for invoices, usage records
- **Expected**: Queries execute using the same connection pool as other services
- **Verification**:
  ```bash
  # Via API endpoint that uses billing service
  curl -X GET http://localhost:3001/api/workspace/billing \
    -H "Authorization: Bearer <token>" \
    # Should return billing data, not connection error
  ```

### CLI-Created Threads Have Valid WorkspaceId

- **Scenario**: CLI creates a thread for a project
- **Expected**: Thread record includes the project's workspaceId, not empty string
- **Verification**:
  ```sql
  SELECT workspace_id, project_id FROM threads
  WHERE created_via = 'cli'
  -- All workspace_id values should be non-null and valid UUIDs
  ```

### Automation Validation Is Comprehensive

- **Scenario 1**: Update automation config with new config, no trigger type provided
  - **Expected**: Existing trigger type is fetched and used for validation
  - **Verification**: Invalid config for trigger type is rejected

- **Scenario 2**: Update automation config with missing trigger type
  - **Expected**: BadRequestError thrown with clear message
  - **Verification**: Request returns 400, not 500

### Cron Field Is Consistent

- **Scenario**: Flow is created with cron schedule trigger
- **Expected**: Schedule is consistently read from `triggerConfig.schedule` throughout execution
- **Verification**: Flow executes on the scheduled time; cron parsing succeeds

### Templates Handled Gracefully

- **Scenario 1**: Templates package is available
  - **Expected**: Templates are loaded and applied
  - **Verification**: Templates feature works correctly

- **Scenario 2**: Templates package is missing
  - **Expected**: Service doesn't crash; warning is logged
  - **Verification**: API continues to function; warning appears in logs

## Technical Acceptance

### Data Consistency

- [ ] All threads created via CLI have valid, non-empty workspaceId
- [ ] All billing operations use the correct database connection
- [ ] All automation configs are validated against their trigger type
- [ ] All cron scheduling references use consistent field names
- [ ] No data inconsistencies introduced by these changes

### Code Quality

- [ ] TypeScript passes with no errors: `pnpm typecheck`
- [ ] ESLint passes with no errors: `pnpm lint`
- [ ] No new warnings introduced
- [ ] Code formatted with Prettier: `pnpm format`

### Error Handling

- [ ] Missing projects throw NotFoundError (404)
- [ ] Missing trigger types throw BadRequestError (400)
- [ ] Invalid automation configs throw BadRequestError (400)
- [ ] Template errors are caught and logged
- [ ] All errors have clear, actionable messages

## Test Acceptance

### Test Coverage

- [ ] Billing service DB connection tests
- [ ] CLI thread creation with project lookup tests
- [ ] CLI thread creation with missing project tests
- [ ] Automation config update with existing trigger type tests
- [ ] Automation config validation failure tests
- [ ] Cron scheduling field consistency tests
- [ ] Template loading and fallback tests
- [ ] All tests pass: `pnpm test`

### Test Quality

- [ ] Tests verify actual data values, not just structure
- [ ] Tests cover success and failure paths
- [ ] Tests use realistic data and scenarios
- [ ] No flaky or timing-dependent tests

## Integration Acceptance

### No Regressions

- [ ] All existing tests continue to pass: `pnpm test`
- [ ] All existing E2E tests continue to pass: `pnpm test:e2e`
- [ ] Manual testing shows no new issues
- [ ] Frontend continues to work correctly

### Database Consistency

- [ ] Database migrations (if any) are included
- [ ] No data loss from these changes
- [ ] Existing data is handled correctly
- [ ] Foreign key constraints are satisfied

### Documentation

- [ ] Field names are documented (schedule not cron)
- [ ] Template behavior is documented
- [ ] Error scenarios are documented

## Performance Acceptance

- [ ] CLI thread creation lookup doesn't significantly increase latency
- [ ] Automation validation doesn't add noticeable delay
- [ ] No N+1 query problems introduced
- [ ] Database indexes are used appropriately

## Sign-Off Checklist

- [ ] All tasks in tasks.md are completed
- [ ] `pnpm build` passes
- [ ] `pnpm typecheck` passes
- [ ] `pnpm lint` passes
- [ ] `pnpm test` passes with no failures
- [ ] Manual testing verifies data consistency
- [ ] No blocking issues remain
- [ ] Story is ready for merge
