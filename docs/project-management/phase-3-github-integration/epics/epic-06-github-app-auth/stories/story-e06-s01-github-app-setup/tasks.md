# E06-S01: Tasks

## T1: Create GitHub App initialization and installation token generation

- [ ] Create `apps/api/src/services/github.ts`
- [ ] Initialize GitHub App using `@octokit/app` with `GITHUB_APP_ID` and `GITHUB_APP_PRIVATE_KEY`
- [ ] Implement `getInstallationToken(installationId: number): Promise<string>` function
- [ ] Generate JWT from App private key for app-level API calls
- [ ] Implement `getInstallationOctokit(installationId: number)` for authenticated API access
- [ ] Add error handling for invalid/expired credentials

## T2: Implement GitHub App webhook verification

- [ ] Create `verifyWebhookSignature(payload: string, signature: string, secret: string): boolean`
- [ ] Use HMAC-SHA256 to compute expected signature from `GITHUB_APP_WEBHOOK_SECRET`
- [ ] Use timing-safe comparison to prevent timing attacks
- [ ] Return descriptive error when signature validation fails
- [ ] Add unit tests for signature verification with valid and invalid payloads

## T3: Create installation token caching

- [ ] Implement in-memory token cache keyed by `installationId`
- [ ] Store token with expiration timestamp (tokens last 1 hour, cache for 55 minutes)
- [ ] Implement `getCachedToken(installationId)` -- return cached token if not expired
- [ ] Implement cache invalidation on token refresh failure
- [ ] Add logging for cache hits, misses, and refreshes
- [ ] Consider using the existing `apps/web/src/lib/cache.ts` pattern if applicable

## T4: Add environment variables

- [ ] Add `GITHUB_APP_ID` to env configuration
- [ ] Add `GITHUB_APP_PRIVATE_KEY` to env configuration (multiline PEM)
- [ ] Add `GITHUB_APP_WEBHOOK_SECRET` to env configuration
- [ ] Update `.env.example` with placeholder values and documentation comments
- [ ] Add env var validation in GitHub service initialization (throw if missing)

## T5: Create GitHub-related types

- [ ] Create `packages/types/src/github.ts`
- [ ] Define `GitHubInstallation` type: `id`, `accountLogin`, `accountType`, `repositorySelection`, `permissions`
- [ ] Define `GitHubPullRequest` type: `id`, `number`, `title`, `body`, `state`, `headBranch`, `baseBranch`, `htmlUrl`, `draft`
- [ ] Define `GitHubCheckRun` type: `id`, `name`, `status`, `conclusion`, `headSha`, `htmlUrl`
- [ ] Define `GitHubWebhookEvent` union type for PR, issue comment, and check run events
- [ ] Export all types from `packages/types/src/index.ts`
