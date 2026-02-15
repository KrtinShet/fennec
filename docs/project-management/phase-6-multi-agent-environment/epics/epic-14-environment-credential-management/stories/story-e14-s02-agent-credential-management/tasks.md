# E14-S02: Tasks

## T1: Create credential management API

- [x] Create `apps/api/src/routes/credentials.ts` with CRUD routes
- [x] POST `/api/credentials` -- store encrypted credential (provider, type, value)
- [x] GET `/api/credentials` -- list credentials (provider, type, masked value, status)
- [x] PUT `/api/credentials/:id` -- update credential value
- [x] DELETE `/api/credentials/:id` -- remove credential
- [x] Scope credentials to workspace level

## T2: Support API key, OAuth, and platform credit modes

- [x] Define credential types: `"api_key"`, `"oauth"`, `"platform"`
- [x] For API key: store encrypted key value
- [x] For OAuth: store encrypted OAuth token (Claude Max, Codex Pro, etc.)
- [x] For platform: no credential stored, agent uses Fennec platform credits
- [x] Store provider association: which credential belongs to which agent type
- [x] Handle credential rotation (update without downtime)

## T3: Create credential settings page

- [x] Create `apps/web/src/components/settings/credential-settings.tsx`
- [x] Display list of agent providers with credential status
- [x] For each provider: show whether API key, OAuth, or platform mode is configured
- [x] Add form to enter/update API key (password field, never display in plaintext)
- [x] Add OAuth flow initiation button for providers that support it
- [x] Show validation status (valid/invalid/untested)

## T4: Wire credential injection into sandbox setup

- [x] Update `packages/sandbox/src/setup.ts` to read credentials for the agent type
- [x] Decrypt credential values using encryption utility
- [x] Write credentials to agent-specific config directories in sandbox:
  - Claude: `~/.claude/` or `ANTHROPIC_API_KEY` env var
  - Gemini: `~/.gemini/` or `GOOGLE_API_KEY` env var
  - Codex: `OPENAI_API_KEY` env var
  - Amp/OpenCode: agent-specific config files
- [x] Set file permissions appropriately in sandbox
- [x] Handle missing credentials: fail with descriptive error before agent spawn

## T5: Implement credential validation

- [x] For API key credentials: make a lightweight API call to validate the key
- [x] Claude: call Anthropic API `GET /v1/models` with the key
- [x] Gemini: call Google AI API health check with the key
- [x] Codex: call OpenAI API `GET /v1/models` with the key
- [x] Store validation result (valid/invalid) and last validated timestamp
- [x] Validate on save and show result to user immediately
