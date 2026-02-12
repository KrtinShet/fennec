# Authentication Flow

> How authentication works in terragon.
> Primary source: `apps/www/src/lib/auth.ts`, `apps/www/src/lib/auth-server.ts`, `apps/www/src/lib/auth-client.ts`

## Authentication Stack

- **Library:** [Better Auth](https://better-auth.com/)
- **Database adapter:** Drizzle (PostgreSQL)
- **Session duration:** 60 days, updated daily
- **Token encryption:** All OAuth tokens encrypted at rest via `@terragon/utils/encryption`

## Auth Providers

### 1. GitHub OAuth (Primary)

```typescript
socialProviders: {
  github: {
    clientId: env.GITHUB_CLIENT_ID,
    clientSecret: env.GITHUB_CLIENT_SECRET,
  },
}
```

- Primary sign-in method
- GitHub access token stored encrypted in `account` table
- Used for repo access (cloning, pushing, PR creation)

### 2. Magic Link (Email)

```typescript
magicLink({
  expiresIn: 15 * 60, // 15 minutes
  sendMagicLink: async ({ email, url }) => {
    // Sends via Resend
  },
});
```

### 3. API Keys

```typescript
apiKey({
  maximumNameLength: 64,
  rateLimit: { enabled: false },
});
```

- Stored in `apikey` table with rate limiting fields
- Used by CLI and external integrations

### 4. Bearer Token

```typescript
bearer(); // Better Auth bearer plugin
```

- For API authentication via `Authorization: Bearer <token>` header

## Auth Plugins

| Plugin        | Purpose                                     |
| ------------- | ------------------------------------------- |
| `admin()`     | Admin panel: ban/unban users, impersonation |
| `bearer()`    | Bearer token auth for APIs                  |
| `apiKey()`    | API key management                          |
| `magicLink()` | Email magic link auth                       |
| `stripe()`    | Stripe subscription integration             |

## Token Encryption

All OAuth tokens are encrypted before storage using `encryptToken()` from `@terragon/utils/encryption`:

```typescript
// In auth.ts databaseHooks:
databaseHooks: {
  account: {
    create: {
      before: async (account) => {
        if (account.accessToken) {
          account.accessToken = encryptToken(account.accessToken, env.ENCRYPTION_MASTER_KEY);
        }
        if (account.refreshToken) {
          account.refreshToken = encryptToken(account.refreshToken, env.ENCRYPTION_MASTER_KEY);
        }
      }
    },
    update: {
      before: async (account) => { /* same encryption */ }
    }
  }
}
```

## User Creation Hooks

When a new user signs up:

1. PostHog event: `user_created`
2. Loops CRM: create contact + send `user_created` event
3. On account link: `maybeGrantSignupBonus()` — credit grant

## Session Management

```typescript
session: {
  expiresIn: 60 * 60 * 24 * 60, // 60 days
  updateAge: 60 * 60 * 24,       // Refresh if older than 1 day
}
```

Sessions stored in `session` table with:

- `token` (unique)
- `expires_at`
- `user_id`
- `impersonated_by` (admin feature)

## API Authentication Flows

### Web App (Server Actions)

- Better Auth session cookie
- Server actions use `getSession()` to validate

### CLI

- ORPC contract at `/api/cli/[[...slug]]`
- Authenticated via API key or bearer token
- `whoami` endpoint for identity discovery

### Daemon → Server

- Each daemon gets a `token` when spawned
- POSTs to `/api/daemon-event` with `X-Daemon-Token` header
- Token validated by `getUserIdOrNullFromDaemonToken()`

### Broadcast (PartyKit)

- WebSocket: `?token=...` or `?apiKey=...` query param
- HTTP POST: `X-Terragon-Secret` header (internal shared secret)
- Both validated against `/api/internal/broadcast` endpoint

### Agent Provider OAuth

Separate from user auth. Stored in `agent_provider_credentials` table:

| Agent    | OAuth/API Key                |
| -------- | ---------------------------- |
| Claude   | OAuth (Anthropic) or API key |
| Codex    | OAuth (OpenAI) or API key    |
| Gemini   | API key                      |
| Amp      | API key                      |
| Opencode | API key                      |

Claude OAuth flow: `apps/www/src/lib/claude-oauth.ts`
OpenAI OAuth flow: `apps/www/src/lib/openai-oauth.ts`

## Middleware

File: `apps/www/src/middleware.ts`

Minimal middleware — only handles access code cookies:

- If `?code=` query param on `/`, `/login`, `/invited` → set cookie, redirect without param

## Trusted Origins

```typescript
trustedOrigins: [
  "www.terragonlabs.com",
  "terragonlabs.com",
  process.env.NEXT_PUBLIC_VERCEL_BRANCH_URL, // Preview deployments
  publicAppUrl(), // Dev mode
];
```

## GitHub App

File: `packages/shared/src/github-app.ts`

Separate from user GitHub OAuth. Used for:

- Repository webhooks (PR events, mentions)
- Installation access tokens for specific repos
- GitHub Check Runs

Configured via `GITHUB_APP_ID` + `GITHUB_APP_PRIVATE_KEY` environment variables.

## Fennec-v2 Notes

- Better Auth is a solid choice — reuse the setup
- Token encryption pattern is important — keep it
- Consider simplifying: GitHub OAuth + API keys may be sufficient initially
- The daemon token pattern is clean for sandbox → server auth
- GitHub App integration is needed for webhook/PR features
