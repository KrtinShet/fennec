# E11-S01: Tasks

## T1: Implement `fennec auth login` -- browser OAuth flow

- [ ] Create `apps/cli/src/commands/auth.ts` with Commander subcommands
- [ ] Start a temporary local HTTP server on a random port for OAuth callback
- [ ] Open the user's browser to `{apiEndpoint}/auth/cli?callback=http://localhost:{port}`
- [ ] Wait for OAuth callback with token, timeout after 120 seconds
- [ ] Store received token in config via `config.ts`
- [ ] Print success message with authenticated user info

## T2: Implement `fennec auth login --token <key>` -- direct API key for CI/headless

- [ ] Add `--token` option to the login command
- [ ] Validate the API key by calling `GET /api/auth/session` with the provided key
- [ ] Store validated token in config file
- [ ] Print success message or error if token is invalid
- [ ] Skip browser flow entirely when `--token` is provided

## T3: Implement `fennec auth status` -- show current auth state

- [ ] Read config file and check for stored token
- [ ] If token exists, validate it against the API (GET /api/auth/session)
- [ ] Display: authenticated user name, email, workspace, token expiry
- [ ] Display: API endpoint being used
- [ ] Handle case where no config exists (print "not authenticated")

## T4: Create `~/.fennec/config.json` management

- [ ] Create `apps/cli/src/lib/config.ts` with read/write functions
- [ ] Define config schema: `{ apiEndpoint, token, userId, defaultWorkspaceId }`
- [ ] Implement `loadConfig()` -- read from `~/.fennec/config.json`, return defaults if missing
- [ ] Implement `saveConfig(config)` -- write to `~/.fennec/config.json`, create directory if needed
- [ ] Implement `clearConfig()` -- remove stored auth data (for logout)
- [ ] Handle file permissions (config should be readable only by user)

## T5: Create API client in `apps/cli/src/lib/client.ts`

- [ ] Create authenticated HTTP client using shared patterns from `apps/web/src/lib/client.ts`
- [ ] Read token and apiEndpoint from config
- [ ] Add `Authorization: Bearer <token>` header to all requests
- [ ] Implement retry with backoff for transient failures
- [ ] Add request/response error handling with user-friendly CLI messages
- [ ] Export typed request methods (get, post, put, delete)
