# Authentication Flow

> How authentication works in Fennec v2.
> Primary sources: `packages/auth/src/index.ts`, `packages/auth/src/client.ts`, `apps/api/src/middleware/auth.ts`

## Authentication Stack

- **Library:** [Better Auth](https://better-auth.com/)
- **Database adapter:** Drizzle (PostgreSQL)
- **Session duration:** 60 days, refreshed if older than 1 day
- **Framework:** Hono.js API server + Next.js frontend

## Auth Providers

### 1. Email & Password

```typescript
emailAndPassword: {
  enabled: true,
}
```

- Standard email/password sign-up and sign-in
- No magic link, no email verification flow (yet)

### 2. GitHub OAuth

```typescript
socialProviders: {
  github: {
    clientId: process.env.GITHUB_CLIENT_ID!,
    clientSecret: process.env.GITHUB_CLIENT_SECRET!,
    scope: ["user:email", "read:user"],
  },
}
```

- OAuth sign-in via GitHub
- Scoped to email and basic user profile

## Auth Plugins

| Plugin     | Purpose                                             |
| ---------- | --------------------------------------------------- |
| `bearer()` | Bearer token auth for API and WebSocket connections |

No other plugins are configured — no `admin()`, `apiKey()`, `magicLink()`, or `stripe()`.

## Session Management

```typescript
session: {
  expiresIn: 60 * 60 * 24 * 60, // 60 days
  updateAge: 60 * 60 * 24,       // Refresh if older than 1 day
}
```

Sessions stored in the `session` table with `token`, `expires_at`, `user_id`.

The session cookie is named `better-auth.session_token`.

## Trusted Origins

```typescript
trustedOrigins: [process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"];
```

## Server Configuration

File: `packages/auth/src/index.ts`

```typescript
export function createAuth(db: DB) {
  return betterAuth({
    baseURL: process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL,
    basePath: "/api/auth",
    secret: process.env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(db, { provider: "pg" }),
    // ...providers, session, plugins
  });
}
```

The auth instance is lazily created (singleton) in the API middleware and realtime handler.

## Client Configuration

File: `packages/auth/src/client.ts`

```typescript
export function createFennecAuthClient(baseURL?: string) {
  return createAuthClient({ baseURL: baseURL ?? "" });
}
```

Used by the Next.js frontend via `better-auth/react` — provides `useSession()`, sign-in/sign-up functions, etc.

## API Authentication Patterns

### Route Auth Matrix

| Route Pattern               | Auth Mechanism    | Notes                                       |
| --------------------------- | ----------------- | ------------------------------------------- |
| `GET /api/health`           | None (public)     | Health check                                |
| `GET /api/ready`            | None (public)     | Readiness check                             |
| `GET /api/metrics`          | None (public)     | Metrics endpoint                            |
| `/api/auth/**`              | None (public)     | Better Auth endpoints                       |
| `/api/ws/**`                | None (public)     | WebSocket upgrade (auth handled separately) |
| `POST /api/daemon-event`    | `X-Daemon-Token`  | Mounted BEFORE `authMiddleware`             |
| `POST /api/webhooks/github` | Webhook signature | HMAC-SHA256 verification                    |
| All other `/api/*` routes   | Session cookie    | Protected by `authMiddleware`               |

### API Server Middleware (`authMiddleware`)

File: `apps/api/src/middleware/auth.ts`

```typescript
const PUBLIC_PATHS = ["/health", "/ready", "/metrics"];
const PUBLIC_PREFIXES = ["/auth/", "/ws/"];

export const authMiddleware = createMiddleware<AuthEnv>(async (c, next) => {
  const path = c.req.path.replace(/^\/api/, "");

  // Skip auth for public paths
  if (
    PUBLIC_PATHS.includes(path) ||
    PUBLIC_PREFIXES.some((p) => path.startsWith(p))
  ) {
    await next();
    return;
  }

  // Validate session via Better Auth
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) {
    return c.json(
      { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
      401,
    );
  }

  c.set("userId", session.user.id);
  c.set("session", session);
  await next();
});
```

Key: the middleware extracts `userId` from the session and makes it available via `c.get("userId")` for all downstream route handlers.

### Daemon Token Auth

File: `apps/api/src/routes/daemon-event.ts`

The daemon event route mounts **before** `authMiddleware` in the Hono app, so it handles its own authentication:

1. Reads token from `X-Daemon-Token` header (primary) or `Authorization: Bearer` (fallback)
2. Compares against `DAEMON_SECRET` env var using **timing-safe comparison** (SHA-256 hash + `crypto.timingSafeEqual`)
3. Rejects with 401 if token is missing or invalid

```typescript
function timingSafeEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a).digest();
  const hashB = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}
```

### GitHub Webhook Auth

File: `apps/api/src/routes/github-webhook.ts`

- Verifies `x-hub-signature-256` header using HMAC-SHA256 with `GITHUB_APP_WEBHOOK_SECRET`
- Mounted before `authMiddleware` (no session required)

### WebSocket Auth

File: `apps/api/src/lib/realtime.ts`

WebSocket connections authenticate via session token passed as a query parameter:

```
ws://localhost:8889/api/ws/thread/:threadId?token=<session_token>
```

The token is validated using Better Auth's bearer plugin:

```typescript
authValidator: async (token) => {
  const session = await auth.api.getSession({
    headers: new Headers({ Authorization: `Bearer ${token}` }),
  });
  if (!session) return null;
  return { userId: session.user.id, workspaceId: "" };
},
```

Channel-level authorization checks workspace membership for thread and sandbox channels.

### CLI Auth

File: `apps/api/src/routes/cli-auth.ts`

Browser-based CLI login flow:

1. CLI starts a local HTTP server
2. Opens browser to `GET /api/auth/cli?callback=<localhost_url>`
3. If user has a valid session cookie → redirects to callback with token + userId
4. If not → renders a Fennec-branded login page (email/password + GitHub OAuth)
5. After login → redirects to callback URL with session token

The callback URL is validated to be a `localhost` or `127.0.0.1` address to prevent open redirect attacks.

## Next.js Frontend Middleware

File: `apps/web/src/middleware.ts`

```typescript
const publicPaths = ["/login", "/signup", "/api/auth"];

export function middleware(request: NextRequest) {
  // Allow public paths; redirect authenticated users away from /login, /signup
  // Redirect unauthenticated users to /login
  const sessionToken = request.cookies.get("better-auth.session_token");
  if (!sessionToken) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}
```

## Agent Credentials

Stored in the `credential` table (workspace-scoped). These are API keys for AI providers used by agents in sandboxes:

- Claude (Anthropic)
- Codex (OpenAI)
- Gemini (Google)
- Others as configured

Managed via `GET/POST /api/workspaces/:workspaceId/credentials`, `PUT/DELETE /api/credentials/:id`.

These are separate from user authentication — they're workspace-level secrets injected into sandbox environments.

## Environment Variables Required

| Variable                    | Purpose                           |
| --------------------------- | --------------------------------- |
| `DATABASE_URL`              | PostgreSQL connection string      |
| `BETTER_AUTH_SECRET`        | Session encryption secret         |
| `BETTER_AUTH_URL`           | Auth base URL (e.g. API server)   |
| `GITHUB_CLIENT_ID`          | GitHub OAuth app client ID        |
| `GITHUB_CLIENT_SECRET`      | GitHub OAuth app client secret    |
| `DAEMON_SECRET`             | Shared secret for daemon → server |
| `GITHUB_APP_WEBHOOK_SECRET` | GitHub webhook HMAC secret        |
