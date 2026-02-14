# E11-S01: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Browser OAuth flow completes end-to-end

- [ ] Running `fennec auth login` opens the default browser to the OAuth page
- [ ] After authenticating in the browser, the CLI receives the token via callback
- [ ] Token is persisted to `~/.fennec/config.json`
- [ ] Subsequent CLI commands use the stored token without re-authentication

### AC2: API key authentication works for headless environments

- [ ] Running `fennec auth login --token fnc_abc123` validates and stores the token
- [ ] Invalid tokens produce a clear error message
- [ ] No browser is opened when `--token` is provided

### AC3: Auth status reports current state accurately

- [ ] `fennec auth status` shows user name, email, and workspace when authenticated
- [ ] `fennec auth status` shows "not authenticated" when no config exists
- [ ] Expired or revoked tokens are detected and reported

### AC4: Config persists across CLI sessions

- [ ] Config file is created at `~/.fennec/config.json` on first auth
- [ ] Config survives CLI process exit and is loaded on next invocation
- [ ] Config file has appropriate permissions (user-only read/write)
