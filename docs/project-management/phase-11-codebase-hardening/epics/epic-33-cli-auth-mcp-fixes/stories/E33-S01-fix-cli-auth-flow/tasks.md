# Story E33-S01 - Tasks

## Overview

4 tasks to fix CLI auth flow and MCP configuration.

## T1: Fix Auth Status Endpoint

**Description**: In `apps/cli/src/commands/auth.ts:33`, use the authenticated API client with proper Bearer token handling instead of raw fetch to public `/auth/get-session`. Ensure Better Auth's Bearer plugin is correctly wired for CLI token validation.

**Acceptance**:

- [x] Auth status command uses `ApiClient` instead of raw fetch
- [x] Bearer token is passed correctly in Authorization header
- [x] Better Auth validates the token correctly
- [x] Session validation works end-to-end
- [x] Error handling displays clear messages when token is invalid/expired

**Implementation Notes**:

- Check `apps/cli/src/lib/api-client.ts` for ApiClient implementation
- Verify Bearer plugin is active in Better Auth config at `packages/auth/src/index.ts`
- Add error handling for network failures and invalid tokens
- Consider logging token validation for debugging

---

## T2: Fix MCP Config File Path

**Description**: In `apps/cli/src/lib/mcp-config.ts:72`, change from `credentials.json` to `config.json` (or use `loadConfig()`) to match where `fennec auth login` saves the token.

**Acceptance**:

- [x] MCP config reads from same file that auth login writes to
- [x] File path is consistent with config system
- [x] Handles missing config file gracefully
- [ ] Tests verify MCP config can read tokens saved by auth flow

**Implementation Notes**:

- Check `apps/cli/src/lib/config.ts` for canonical config file location
- Verify `fennec auth login` actually saves to this location
- May need to refactor config loading to use shared `loadConfig()` function
- Add validation that config file exists before attempting to read

---

## T3: Fix MCP Config API URL Field

**Description**: In `apps/cli/src/lib/mcp-config.ts:93`, change `config.apiUrl` to `config.apiEndpoint` to match the actual config field name in `apps/cli/src/lib/config.ts:7`.

**Acceptance**:

- [x] MCP config correctly references the API URL field in config
- [x] Generated MCP config contains correct API endpoint URL
- [x] Field name matches schema in `apps/cli/src/lib/config.ts`
- [ ] Tests verify MCP config generation with correct endpoint

**Implementation Notes**:

- Review config schema in `apps/cli/src/lib/config.ts:7` to verify field name
- Check if other code references `apiUrl` vs `apiEndpoint` (consistency check)
- Update any related documentation or examples
- Verify generated MCP config is valid before and after fix

---

## T4: Add Tests Verifying Auth Flow Works End-to-End

**Description**: Add comprehensive tests covering the entire auth flow from login through MCP config generation.

**Acceptance**:

- [ ] Test covers `fennec auth login` → token saved to file
- [ ] Test covers `fennec auth status` → validates token via API
- [ ] Test covers MCP config generation → reads token from file
- [ ] Test covers MCP config → contains correct API URL
- [ ] All tests pass with current implementation
- [ ] Tests document expected behavior for maintainability

**Implementation Notes**:

- Create test file at `apps/cli/src/__tests__/auth-flow.test.ts` or similar
- Mock API client responses for auth validation
- Mock file system if needed (or use temp files)
- Test both happy path and error scenarios
- Consider adding integration test that uses real local API if possible

---

## Task Dependencies

- T1 depends on: Nothing (independent)
- T2 depends on: Understanding config file location (can research T1)
- T3 depends on: Understanding config schema (can research T1-2)
- T4 depends on: T1, T2, T3 complete (to test end-to-end flow)

## Effort Estimate

- T1: 2-3 hours (API client integration, Bearer token handling)
- T2: 1-2 hours (file path investigation and update)
- T3: 1 hour (field name update and validation)
- T4: 2-3 hours (comprehensive test writing)

**Total**: ~6-9 hours
