# Story E33-S01 - Acceptance Criteria

## Manual Testing Checklist

### Auth Login Flow

- [ ] Run `fennec auth login` with valid email/password
- [ ] Verify token is saved to correct config file
- [ ] Verify config file contains all required fields (token, apiEndpoint, etc.)
- [ ] Run `fennec auth login` again with different user
- [ ] Verify previous token is overwritten

### Auth Status Validation

- [ ] Run `fennec auth status` with valid token
- [ ] Verify it displays: user email, token validity, session info
- [ ] Run `fennec auth status` without valid token
- [ ] Verify it displays clear error message
- [ ] Run `fennec auth status` with expired token
- [ ] Verify it displays expiration message

### MCP Config Generation

- [ ] After successful login, run `fennec mcp-config` (or equivalent)
- [ ] Verify generated config contains token from config file
- [ ] Verify generated config contains correct API endpoint URL
- [ ] Verify MCP schema is valid (can be consumed by Claude)
- [ ] Verify config file path is consistent with auth login flow

### End-to-End Integration

- [ ] Complete flow: login → status → generate MCP config
- [ ] Verify all steps work together without errors
- [ ] Verify each step reads correct files and passes correct values to next step

## Automated Test Checklist

### Unit Tests

- [ ] Auth command correctly calls ApiClient with Bearer token
- [ ] MCP config correctly loads token from config file
- [ ] MCP config correctly references apiEndpoint field
- [ ] Config file path is consistent across modules

### Integration Tests

- [ ] Auth login → status flow works end-to-end
- [ ] Auth login → MCP config generation works end-to-end
- [ ] Error handling for missing/invalid tokens
- [ ] Error handling for missing config files

## Code Review Checklist

- [ ] No hardcoded file paths or API URLs
- [ ] Error messages are clear and actionable
- [ ] Bearer token is never logged or exposed in output
- [ ] Config file handling is safe (proper error handling, file exists checks)
- [ ] API client integration follows patterns in codebase
- [ ] Tests have good coverage of happy path and error cases
- [ ] Documentation is updated (CLI README, inline comments)
- [ ] No regressions in other CLI commands

## Deployment Checklist

- [ ] All tests pass: `pnpm test`
- [ ] TypeScript compilation clean: `pnpm typecheck`
- [ ] Linting clean: `pnpm lint`
- [ ] Code formatting correct: `pnpm format`
- [ ] CLI builds successfully: `pnpm --filter @fennec/cli build`

## Success Metrics

✅ **Story complete when:**

1. All 4 tasks are completed and tested
2. All manual tests pass
3. All automated tests pass
4. Code review approves all changes
5. No new warnings or errors in build/lint/type-check
6. Team can successfully authenticate via CLI and generate valid MCP configs
