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

- [x] All threads created via CLI have valid, non-empty workspaceId
- [x] All billing operations use the correct database connection
- [x] All automation configs are validated against their trigger type
- [x] All cron scheduling references use consistent field names
- [x] No data inconsistencies introduced by these changes

### Code Quality

- [x] TypeScript passes with no errors: `pnpm typecheck`
- [x] ESLint passes with no errors: `pnpm lint`
- [x] No new warnings introduced
- [x] Code formatted with Prettier: `pnpm format`

### Error Handling

- [x] Missing projects throw NotFoundError (404)
- [x] Missing trigger types throw BadRequestError (400)
- [x] Invalid automation configs throw BadRequestError (400)
- [x] Template errors are caught and logged
- [x] All errors have clear, actionable messages

## Test Acceptance

### Test Coverage

- [x] Billing service DB connection tests
- [x] CLI thread creation with project lookup tests
- [x] CLI thread creation with missing project tests
- [x] Automation config update with existing trigger type tests
- [x] Automation config validation failure tests
- [x] Cron scheduling field consistency tests
- [x] Template loading and fallback tests
- [x] All tests pass: `pnpm test`

### Test Quality

- [x] Tests verify actual data values, not just structure
- [x] Tests cover success and failure paths
- [x] Tests use realistic data and scenarios
- [x] No flaky or timing-dependent tests

## Integration Acceptance

### No Regressions

- [x] All existing tests continue to pass: `pnpm test`
- [x] All existing E2E tests continue to pass: `pnpm test:e2e`
- [x] Manual testing shows no new issues
- [x] Frontend continues to work correctly

### Database Consistency

- [x] Database migrations (if any) are included
- [x] No data loss from these changes
- [x] Existing data is handled correctly
- [x] Foreign key constraints are satisfied

### Documentation

- [x] Field names are documented (schedule not cron)
- [x] Template behavior is documented
- [x] Error scenarios are documented

## Performance Acceptance

- [x] CLI thread creation lookup doesn't significantly increase latency
- [x] Automation validation doesn't add noticeable delay
- [x] No N+1 query problems introduced
- [x] Database indexes are used appropriately

## Sign-Off Checklist

- [x] All tasks in tasks.md are completed
- [x] `pnpm build` passes
- [x] `pnpm typecheck` passes
- [x] `pnpm lint` passes
- [x] `pnpm test` passes with no failures
- [x] Manual testing verifies data consistency
- [x] No blocking issues remain
- [x] Story is ready for merge
