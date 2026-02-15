# E06-S01: Tasks

## T1: Create GitHub App initialization and installation token generation

- [x] Create `apps/api/src/services/github.ts`
- [x] Initialize GitHub App using `@octokit/app` with `GITHUB_APP_ID` and `GITHUB_APP_PRIVATE_KEY`
- [x] Implement `getInstallationToken(installationId: number): Promise<string>` function
- [x] Generate JWT from App private key for app-level API calls
- [x] Implement `getInstallationOctokit(installationId: number)` for authenticated API access
- [x] Add error handling for invalid/expired credentials

## T2: Implement GitHub App webhook verification

- [x] Create `verifyWebhookSignature(payload: string, signature: string, secret: string): boolean`
- [x] Use HMAC-SHA256 to compute expected signature from `GITHUB_APP_WEBHOOK_SECRET`
- [x] Use timing-safe comparison to prevent timing attacks
- [x] Return descriptive error when signature validation fails
- [x] Add unit tests for signature verification with valid and invalid payloads

## T3: Create installation token caching

- [x] Implement in-memory token cache keyed by `installationId`
- [x] Store token with expiration timestamp (tokens last 1 hour, cache for 55 minutes)
- [x] Implement `getCachedToken(installationId)` -- return cached token if not expired
- [x] Implement cache invalidation on token refresh failure
- [x] Add logging for cache hits, misses, and refreshes
- [x] Consider using the existing `apps/web/src/lib/cache.ts` pattern if applicable

## T4: Add environment variables

- [x] Add `GITHUB_APP_ID` to env configuration
- [x] Add `GITHUB_APP_PRIVATE_KEY` to env configuration (multiline PEM)
- [x] Add `GITHUB_APP_WEBHOOK_SECRET` to env configuration
- [x] Update `.env.example` with placeholder values and documentation comments
- [x] Add env var validation in GitHub service initialization (throw if missing)

## T5: Create GitHub-related types

- [x] Create `packages/types/src/github.ts`
- [x] Define `GitHubInstallation` type: `id`, `accountLogin`, `accountType`, `repositorySelection`, `permissions`
- [x] Define `GitHubPullRequest` type: `id`, `number`, `title`, `body`, `state`, `headBranch`, `baseBranch`, `htmlUrl`, `draft`
- [x] Define `GitHubCheckRun` type: `id`, `name`, `status`, `conclusion`, `headSha`, `htmlUrl`
- [x] Define `GitHubWebhookEvent` union type for PR, issue comment, and check run events
- [x] Export all types from `packages/types/src/index.ts`
