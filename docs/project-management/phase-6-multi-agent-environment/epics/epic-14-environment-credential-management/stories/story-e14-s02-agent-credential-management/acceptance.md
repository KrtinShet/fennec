# E14-S02: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Users can store and manage agent credentials

- [ ] Credentials can be created, updated, and deleted per agent provider
- [ ] Credential list shows provider, type, and masked value
- [ ] Settings UI provides clear management for each provider

### AC2: Credentials are encrypted and secure

- [ ] Credential values are encrypted at rest using AES-256-GCM
- [ ] Plaintext credentials never appear in API responses
- [ ] Credentials are never logged or exposed in error messages
- [ ] Credential files in sandbox have appropriate permissions

### AC3: Credentials are injected into sandboxes

- [ ] Sandbox setup writes credentials to correct agent config directories
- [ ] Agents can authenticate with their respective APIs using injected credentials
- [ ] Missing credentials produce a clear error before agent spawn

### AC4: Credential validation works before saving

- [ ] Valid API keys pass validation and show success
- [ ] Invalid API keys fail validation with descriptive error
- [ ] Validation result is displayed in the UI immediately after save
