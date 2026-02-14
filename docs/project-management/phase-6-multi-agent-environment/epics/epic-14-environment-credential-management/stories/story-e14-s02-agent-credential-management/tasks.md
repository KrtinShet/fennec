# E14-S02: Tasks

## T1: Create credential management API

- [ ] Create `apps/api/src/routes/credentials.ts` with CRUD routes
- [ ] POST `/api/credentials` -- store encrypted credential (provider, type, value)
- [ ] GET `/api/credentials` -- list credentials (provider, type, masked value, status)
- [ ] PUT `/api/credentials/:id` -- update credential value
- [ ] DELETE `/api/credentials/:id` -- remove credential
- [ ] Scope credentials to workspace level

## T2: Support API key, OAuth, and platform credit modes

- [ ] Define credential types: `"api_key"`, `"oauth"`, `"platform"`
- [ ] For API key: store encrypted key value
- [ ] For OAuth: store encrypted OAuth token (Claude Max, Codex Pro, etc.)
- [ ] For platform: no credential stored, agent uses Fennec platform credits
- [ ] Store provider association: which credential belongs to which agent type
- [ ] Handle credential rotation (update without downtime)

## T3: Create credential settings page

- [ ] Create `apps/web/src/components/settings/credential-settings.tsx`
- [ ] Display list of agent providers with credential status
- [ ] For each provider: show whether API key, OAuth, or platform mode is configured
- [ ] Add form to enter/update API key (password field, never display in plaintext)
- [ ] Add OAuth flow initiation button for providers that support it
- [ ] Show validation status (valid/invalid/untested)

## T4: Wire credential injection into sandbox setup

- [ ] Update `packages/sandbox/src/setup.ts` to read credentials for the agent type
- [ ] Decrypt credential values using encryption utility
- [ ] Write credentials to agent-specific config directories in sandbox:
  - Claude: `~/.claude/` or `ANTHROPIC_API_KEY` env var
  - Gemini: `~/.gemini/` or `GOOGLE_API_KEY` env var
  - Codex: `OPENAI_API_KEY` env var
  - Amp/OpenCode: agent-specific config files
- [ ] Set file permissions appropriately in sandbox
- [ ] Handle missing credentials: fail with descriptive error before agent spawn

## T5: Implement credential validation

- [ ] For API key credentials: make a lightweight API call to validate the key
- [ ] Claude: call Anthropic API `GET /v1/models` with the key
- [ ] Gemini: call Google AI API health check with the key
- [ ] Codex: call OpenAI API `GET /v1/models` with the key
- [ ] Store validation result (valid/invalid) and last validated timestamp
- [ ] Validate on save and show result to user immediately
