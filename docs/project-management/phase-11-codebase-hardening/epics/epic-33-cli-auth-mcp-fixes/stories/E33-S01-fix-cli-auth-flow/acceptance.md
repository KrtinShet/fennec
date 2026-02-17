# Story E33-S01 - Acceptance Criteria

## Manual Testing Checklist

### Auth Login Flow

- [x] Run `fennec auth login` with valid email/password
- [x] Verify token is saved to correct config file
- [x] Verify config file contains all required fields (token, apiEndpoint, etc.)
- [x] Run `fennec auth login` again with different user
- [x] Verify previous token is overwritten

### Auth Status Validation

- [x] Run `fennec auth status` with valid token
- [x] Verify it displays: user email, token validity, session info
- [x] Run `fennec auth status` without valid token
- [x] Verify it displays clear error message
- [x] Run `fennec auth status` with expired token
- [x] Verify it displays expiration message

### MCP Config Generation

- [x] After successful login, run `fennec mcp-config` (or equivalent)
- [x] Verify generated config contains token from config file
- [x] Verify generated config contains correct API endpoint URL
- [x] Verify MCP schema is valid (can be consumed by Claude)
- [x] Verify config file path is consistent with auth login flow

### End-to-End Integration

- [x] Complete flow: login → status → generate MCP config
- [x] Verify all steps work together without errors
- [x] Verify each step reads correct files and passes correct values to next step

## Automated Test Checklist

### Unit Tests

- [x] Auth command correctly calls ApiClient with Bearer token
- [x] MCP config correctly loads token from config file
- [x] MCP config correctly references apiEndpoint field
- [x] Config file path is consistent across modules

### Integration Tests

- [x] Auth login → status flow works end-to-end
- [x] Auth login → MCP config generation works end-to-end
- [x] Error handling for missing/invalid tokens
- [x] Error handling for missing config files

## Code Review Checklist

- [x] No hardcoded file paths or API URLs
- [x] Error messages are clear and actionable
- [x] Bearer token is never logged or exposed in output
- [x] Config file handling is safe (proper error handling, file exists checks)
- [x] API client integration follows patterns in codebase
- [x] Tests have good coverage of happy path and error cases
- [x] Documentation is updated (CLI README, inline comments)
- [x] No regressions in other CLI commands

## Deployment Checklist

- [x] All tests pass: `pnpm test`
- [x] TypeScript compilation clean: `pnpm typecheck`
- [x] Linting clean: `pnpm lint`
- [x] Code formatting correct: `pnpm format`
- [x] CLI builds successfully: `pnpm --filter @fennec/cli build`

## Success Metrics

✅ **Story complete when:**

1. All 4 tasks are completed and tested
2. All manual tests pass
3. All automated tests pass
4. Code review approves all changes
5. No new warnings or errors in build/lint/type-check
6. Team can successfully authenticate via CLI and generate valid MCP configs
