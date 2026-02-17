# Epic E33 - Stories

## Summary

2 stories to fix CLI authentication and session management:

| Story                                                   | Title                    | Week | Days | Status      |
| ------------------------------------------------------- | ------------------------ | ---- | ---- | ----------- |
| [E33-S01](./E33-S01-fix-cli-auth-flow/README.md)        | Fix CLI Auth Flow        | 34   | 1-3  | Not Started |
| [E33-S02](./E33-S02-fix-cli-session-commands/README.md) | Fix CLI Session Commands | 34   | 3-5  | Not Started |

## Story Descriptions

### E33-S01: Fix CLI Auth Flow

Fix CLI authentication so `fennec auth login` and `fennec auth status` work correctly, and MCP config generation reads the right files.

**Key fixes:**

- Use authenticated API client with Bearer token handling
- Fix MCP config file path from `credentials.json` to `config.json`
- Fix MCP config API URL field from `apiUrl` to `apiEndpoint`
- Add end-to-end tests

### E33-S02: Fix CLI Session Commands

Fix CLI session commands that have response parsing and request body issues.

**Key fixes:**

- Remove double-unwrap in session status response parsing
- Fix session push request body to match API expectations
- Handle future dates in relative time formatting
- Add tests for each fix
