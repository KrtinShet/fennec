# E11-S01: Tasks

## T1: Implement `fennec auth login` -- browser OAuth flow

- [x] Create `apps/cli/src/commands/auth.ts` with Commander subcommands
- [x] Start a temporary local HTTP server on a random port for OAuth callback
- [x] Open the user's browser to `{apiEndpoint}/auth/cli?callback=http://localhost:{port}`
- [x] Wait for OAuth callback with token, timeout after 120 seconds
- [x] Store received token in config via `config.ts`
- [x] Print success message with authenticated user info

## T2: Implement `fennec auth login --token <key>` -- direct API key for CI/headless

- [x] Add `--token` option to the login command
- [x] Validate the API key by calling `GET /api/auth/session` with the provided key
- [x] Store validated token in config file
- [x] Print success message or error if token is invalid
- [x] Skip browser flow entirely when `--token` is provided

## T3: Implement `fennec auth status` -- show current auth state

- [x] Read config file and check for stored token
- [x] If token exists, validate it against the API (GET /api/auth/session)
- [x] Display: authenticated user name, email, workspace, token expiry
- [x] Display: API endpoint being used
- [x] Handle case where no config exists (print "not authenticated")

## T4: Create `~/.fennec/config.json` management

- [x] Create `apps/cli/src/lib/config.ts` with read/write functions
- [x] Define config schema: `{ apiEndpoint, token, userId, defaultWorkspaceId }`
- [x] Implement `loadConfig()` -- read from `~/.fennec/config.json`, return defaults if missing
- [x] Implement `saveConfig(config)` -- write to `~/.fennec/config.json`, create directory if needed
- [x] Implement `clearConfig()` -- remove stored auth data (for logout)
- [x] Handle file permissions (config should be readable only by user)

## T5: Create API client in `apps/cli/src/lib/client.ts`

- [x] Create authenticated HTTP client using shared patterns from `apps/web/src/lib/client.ts`
- [x] Read token and apiEndpoint from config
- [x] Add `Authorization: Bearer <token>` header to all requests
- [x] Implement retry with backoff for transient failures
- [x] Add request/response error handling with user-friendly CLI messages
- [x] Export typed request methods (get, post, put, delete)
