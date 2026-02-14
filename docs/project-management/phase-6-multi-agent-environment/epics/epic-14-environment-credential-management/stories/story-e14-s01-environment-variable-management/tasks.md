# E14-S01: Tasks

## T1: Create `apps/api/src/routes/environment.ts` -- CRUD routes for per-repo env vars

- [ ] Create GET `/api/repositories/:id/env` -- list env vars (values masked)
- [ ] Create POST `/api/repositories/:id/env` -- create env var (key, value)
- [ ] Create PUT `/api/repositories/:id/env/:key` -- update env var value
- [ ] Create DELETE `/api/repositories/:id/env/:key` -- delete env var
- [ ] Add auth middleware and repository access validation
- [ ] Return masked values (show only last 4 chars) in list responses

## T2: Create `apps/api/src/services/environment.ts` -- encrypted env var storage

- [ ] Implement `createEnvVar(repoId, key, value)` -- encrypt and store
- [ ] Implement `updateEnvVar(repoId, key, value)` -- encrypt and update
- [ ] Implement `deleteEnvVar(repoId, key)` -- remove from storage
- [ ] Implement `listEnvVars(repoId)` -- return list with masked values
- [ ] Implement `getDecryptedEnvVars(repoId)` -- return full values for sandbox injection
- [ ] Validate env var key format (uppercase, alphanumeric + underscore)

## T3: Create `packages/utils/src/encryption.ts` -- AES-256-GCM encryption

- [ ] Implement `encrypt(plaintext: string, key: string): EncryptedPayload`
- [ ] Implement `decrypt(payload: EncryptedPayload, key: string): string`
- [ ] `EncryptedPayload` type: `{ ciphertext: string, iv: string, tag: string }`
- [ ] Use Node.js `crypto` module with AES-256-GCM algorithm
- [ ] Generate random IV for each encryption operation
- [ ] Derive encryption key from `ENCRYPTION_SECRET` env var using PBKDF2
- [ ] Add unit tests for encrypt/decrypt round-trip

## T4: Create `apps/web/src/api/environment.ts` -- TanStack Query hooks

- [ ] Create `useGetEnvVars(repoId)` hook following existing hook patterns
- [ ] Create `useCreateEnvVar()` mutation hook
- [ ] Create `useUpdateEnvVar()` mutation hook
- [ ] Create `useDeleteEnvVar()` mutation hook
- [ ] Invalidate env var queries on successful mutations
- [ ] Follow `{ resource, resourceLoading, resourceError, resourceEmpty }` pattern

## T5: Create environment settings page in project settings UI

- [ ] Create `apps/web/src/components/settings/environment-settings.tsx`
- [ ] Display table of existing env vars with key and masked value
- [ ] Add form to create new env var (key input, value input)
- [ ] Add edit button per row to update value (value shown as password field)
- [ ] Add delete button per row with confirmation dialog
- [ ] Show empty state when no env vars are configured
