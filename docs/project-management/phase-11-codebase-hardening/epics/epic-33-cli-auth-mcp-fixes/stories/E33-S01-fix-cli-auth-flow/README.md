# Story E33-S01 - Fix CLI Auth Flow

**Status**: Not Started
**Priority**: HIGH
**Sprint**: Sprint 17
**Week**: 34
**Days**: 1-3

## Goal

Fix CLI authentication so `fennec auth login` and `fennec auth status` work correctly, and MCP config generation reads the right files.

## Context

The CLI authentication flow is broken at multiple points:

1. **Auth status endpoint** (`apps/cli/src/commands/auth.ts:33`): Uses raw fetch to a public endpoint instead of the authenticated API client with Bearer token handling
2. **MCP config file path** (`apps/cli/src/lib/mcp-config.ts:72`): Reads from `credentials.json` but the auth command saves to `config.json`
3. **MCP config API URL field** (`apps/cli/src/lib/mcp-config.ts:93`): References `config.apiUrl` but the actual field in config is `config.apiEndpoint`

These bugs prevent the CLI from:

- Validating sessions correctly
- Generating valid MCP configs
- Working with the daemon for task execution

## Success Criteria

- [ ] `fennec auth login` saves token to correct file
- [ ] `fennec auth status` validates session via authenticated API client with Bearer token
- [ ] MCP config reads token from correct file (`config.json`)
- [ ] MCP config uses correct API URL field (`apiEndpoint`)
- [ ] End-to-end auth flow passes new tests

## Technical Details

### Fix 1: Auth Status Endpoint

**File**: `apps/cli/src/commands/auth.ts:33`

Currently:

```typescript
const res = await fetch(`${config.apiEndpoint}/auth/get-session`);
```

Should use the authenticated API client:

```typescript
const apiClient = createApiClient(token)
const session = await apiClient.request(...)
```

**Notes**:

- Better Auth's Bearer plugin should be wired for token validation
- Check `packages/auth/src/` for Bearer plugin configuration
- Ensure Bearer token is passed as `Authorization: Bearer <token>`

### Fix 2: MCP Config File Path

**File**: `apps/cli/src/lib/mpc-config.ts:72`

Currently reads:

```typescript
const credentials = loadJson("./credentials.json");
```

Should read from:

```typescript
const config = loadConfig(); // or './config.json'
```

**Notes**:

- The `fennec auth login` command saves to the location returned by `getConfigPath()` or similar
- Check `apps/cli/src/lib/config.ts` for the canonical config file location
- Ensure consistency between where auth saves and where MCP config reads

### Fix 3: MCP Config API URL Field

**File**: `apps/cli/src/lib/mpc-config.ts:93`

Currently uses:

```typescript
config.apiUrl;
```

Should use:

```typescript
config.apiEndpoint;
```

**Notes**:

- The config file structure is defined in `apps/cli/src/lib/config.ts:7`
- Verify the actual field name in the config schema
- May need to update config schema itself if field names are inconsistent

## Tasks

See [tasks.md](./tasks.md)

## Acceptance Criteria

See [acceptance.md](./acceptance.md)

## Implementation Notes

- Coordinate with Better Auth team if Bearer plugin needs adjustments
- Add debug logging to help troubleshoot token flow
- Update CLI README with auth flow documentation
- Consider adding integration test that validates full auth → MCP config flow
