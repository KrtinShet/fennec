# E14-S01: Tasks

## T1: Create `apps/api/src/routes/environment.ts` -- CRUD routes for per-repo env vars

- [x] Create GET `/api/repositories/:id/env` -- list env vars (values masked)
- [x] Create POST `/api/repositories/:id/env` -- create env var (key, value)
- [x] Create PUT `/api/repositories/:id/env/:key` -- update env var value
- [x] Create DELETE `/api/repositories/:id/env/:key` -- delete env var
- [x] Add auth middleware and repository access validation
- [x] Return masked values (show only last 4 chars) in list responses

## T2: Create `apps/api/src/services/environment.ts` -- encrypted env var storage

- [x] Implement `createEnvVar(repoId, key, value)` -- encrypt and store
- [x] Implement `updateEnvVar(repoId, key, value)` -- encrypt and update
- [x] Implement `deleteEnvVar(repoId, key)` -- remove from storage
- [x] Implement `listEnvVars(repoId)` -- return list with masked values
- [x] Implement `getDecryptedEnvVars(repoId)` -- return full values for sandbox injection
- [x] Validate env var key format (uppercase, alphanumeric + underscore)

## T3: Create `packages/utils/src/encryption.ts` -- AES-256-GCM encryption

- [x] Implement `encrypt(plaintext: string, key: string): EncryptedPayload`
- [x] Implement `decrypt(payload: EncryptedPayload, key: string): string`
- [x] `EncryptedPayload` type: `{ ciphertext: string, iv: string, tag: string }`
- [x] Use Node.js `crypto` module with AES-256-GCM algorithm
- [x] Generate random IV for each encryption operation
- [x] Derive encryption key from `ENCRYPTION_SECRET` env var using PBKDF2
- [x] Add unit tests for encrypt/decrypt round-trip

## T4: Create `apps/web/src/api/environment.ts` -- TanStack Query hooks

- [x] Create `useGetEnvVars(repoId)` hook following existing hook patterns
- [x] Create `useCreateEnvVar()` mutation hook
- [x] Create `useUpdateEnvVar()` mutation hook
- [x] Create `useDeleteEnvVar()` mutation hook
- [x] Invalidate env var queries on successful mutations
- [x] Follow `{ resource, resourceLoading, resourceError, resourceEmpty }` pattern

## T5: Create environment settings page in project settings UI

- [x] Create `apps/web/src/components/settings/environment-settings.tsx`
- [x] Display table of existing env vars with key and masked value
- [x] Add form to create new env var (key input, value input)
- [x] Add edit button per row to update value (value shown as password field)
- [x] Add delete button per row with confirmation dialog
- [x] Show empty state when no env vars are configured
