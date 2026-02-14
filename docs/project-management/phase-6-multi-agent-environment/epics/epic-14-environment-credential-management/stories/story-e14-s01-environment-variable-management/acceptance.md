# E14-S01: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Users can CRUD env vars per repo

- [ ] Creating an env var stores it encrypted in the database
- [ ] Listing env vars shows keys with masked values
- [ ] Updating an env var re-encrypts with the new value
- [ ] Deleting an env var removes it completely

### AC2: Values are encrypted at rest

- [ ] Env var values are stored as AES-256-GCM encrypted payloads
- [ ] Raw values are never stored in the database
- [ ] Encrypted values cannot be decrypted without the encryption secret
- [ ] Encrypt/decrypt round-trip preserves original value

### AC3: Env vars are injected into sandbox at boot

- [ ] Sandbox setup reads decrypted env vars for the repository
- [ ] Env vars are available as environment variables inside the sandbox
- [ ] Agent processes can access the env vars during execution

### AC4: Settings UI provides complete management

- [ ] Environment settings page displays all env vars for the repository
- [ ] Add, edit, and delete operations work from the UI
- [ ] Values are never displayed in plaintext (always masked or in password fields)
