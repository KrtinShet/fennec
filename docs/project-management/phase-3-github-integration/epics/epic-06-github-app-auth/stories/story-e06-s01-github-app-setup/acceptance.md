# E06-S01: Acceptance Criteria

## Outcome-Based Criteria

### AC1: GitHub App can generate installation tokens for repos

- [ ] `getInstallationToken(installationId)` returns a valid token string
- [ ] Token can be used to make authenticated GitHub API calls (e.g., list repos)
- [ ] Token generation handles invalid installation IDs with descriptive error
- [ ] App initialization fails gracefully with clear error when env vars are missing

### AC2: Webhook signatures validate correctly

- [ ] Valid webhook payloads pass signature verification
- [ ] Tampered payloads fail signature verification
- [ ] Missing signature header returns false (not a crash)
- [ ] Timing-safe comparison is used (no timing side-channel)

### AC3: Token caching reduces API calls

- [ ] Second call for same installation ID within 55 minutes returns cached token
- [ ] Cache miss triggers new token generation
- [ ] Expired cached tokens trigger refresh automatically
- [ ] Cache logs are present for debugging (hit/miss/refresh)

### AC4: GitHub types are available across the monorepo

- [ ] `import { GitHubPullRequest, GitHubCheckRun } from "@fennec/types"` resolves correctly
- [ ] Types compile without errors (`pnpm typecheck`)
- [ ] All type fields are properly typed (no `any`)
