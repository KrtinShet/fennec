# 07 — Authentication

> How authentication works across the Fennec stack: web sessions, daemon tokens, WebSocket connections, CLI login, and the v3 JWT evolution.
>
> Primary sources: `packages/auth/src/index.ts`, `packages/auth/src/client.ts`, `apps/api/src/middleware/auth.ts`

---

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

Standard email/password sign-up and sign-in. No magic link or email verification flow (yet).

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

OAuth sign-in via GitHub, scoped to email and basic user profile.

## Auth Plugins

| Plugin     | Purpose                                             |
| ---------- | --------------------------------------------------- |
| `bearer()` | Bearer token auth for API and WebSocket connections |

No other plugins are configured — no `admin()`, `apiKey()`, `magicLink()`, or `stripe()`.

---

## Session Management

```typescript
session: {
  expiresIn: 60 * 60 * 24 * 60, // 60 days
  updateAge: 60 * 60 * 24,       // Refresh if older than 1 day
}
```

Sessions are stored in the `session` table with `token`, `expires_at`, `user_id`. The session cookie is named `better-auth.session_token`.

## Trusted Origins

```typescript
trustedOrigins: [process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"];
```

---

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

---

## Route Auth Matrix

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

---

## API Server Middleware (`authMiddleware`)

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

The middleware extracts `userId` from the session and makes it available via `c.get("userId")` for all downstream route handlers.

---

## Daemon Token Auth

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

## GitHub Webhook Auth

File: `apps/api/src/routes/github-webhook.ts`

- Verifies `x-hub-signature-256` header using HMAC-SHA256 with `GITHUB_APP_WEBHOOK_SECRET`
- Mounted before `authMiddleware` (no session required)

## WebSocket Auth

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

## CLI Auth

File: `apps/api/src/routes/cli-auth.ts`

Browser-based CLI login flow:

1. CLI starts a local HTTP server
2. Opens browser to `GET /api/auth/cli?callback=<localhost_url>`
3. If user has a valid session cookie, redirects to callback with token + userId
4. If not, renders a Fennec-branded login page (email/password + GitHub OAuth)
5. After login, redirects to callback URL with session token

The callback URL is validated to be a `localhost` or `127.0.0.1` address to prevent open redirect attacks.

---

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

---

## Agent Credentials

Stored in the `credential` table (workspace-scoped). These are API keys for AI providers used by agents in sandboxes:

- Claude (Anthropic)
- Codex (OpenAI)
- Gemini (Google)
- Others as configured

Managed via `GET/POST /api/workspaces/:workspaceId/credentials`, `PUT/DELETE /api/credentials/:id`.

These are separate from user authentication — they are workspace-level secrets injected into sandbox environments.

---

## Auth Mechanism Inventory

| Mechanism       | Files                                                           | Token Format                                       | Validation Method                          | Revocation          | Scope Support |
| --------------- | --------------------------------------------------------------- | -------------------------------------------------- | ------------------------------------------ | ------------------- | ------------- |
| Session cookie  | `packages/auth/src/index.ts`, `apps/api/src/middleware/auth.ts` | `better-auth.session_token` cookie                 | `auth.api.getSession()` via Better Auth    | Yes (session table) | No            |
| Daemon token    | `apps/api/src/routes/daemon-event.ts`                           | `X-Daemon-Token` header or `Authorization: Bearer` | Timing-safe compare vs `DAEMON_SECRET` env | No                  | No            |
| WebSocket token | `apps/api/src/lib/realtime.ts`                                  | `?token=` query param (session token)              | Bearer plugin via `auth.api.getSession()`  | Yes (session table) | No            |
| CLI auth        | `apps/api/src/routes/cli-auth.ts`                               | Session token via browser redirect                 | Same as session cookie                     | Yes                 | No            |
| GitHub webhook  | `apps/api/src/routes/github-webhook.ts`                         | `x-hub-signature-256` header                       | HMAC-SHA256 verification                   | N/A                 | N/A           |

---

## Environment Variables Required

| Variable                    | Purpose                            |
| --------------------------- | ---------------------------------- |
| `DATABASE_URL`              | PostgreSQL connection string       |
| `BETTER_AUTH_SECRET`        | Session encryption secret          |
| `BETTER_AUTH_URL`           | Auth base URL (e.g. API server)    |
| `GITHUB_CLIENT_ID`          | GitHub OAuth app client ID         |
| `GITHUB_CLIENT_SECRET`      | GitHub OAuth app client secret     |
| `DAEMON_SECRET`             | Shared secret for daemon to server |
| `GITHUB_APP_WEBHOOK_SECRET` | GitHub webhook HMAC secret         |

---

## Phase 12 Evolution (v3): Unified JWT Auth

> Status: **Partially Implemented** (Phase 12 / E44 — Unified Token-Based Auth)
> E44-S01 is complete: token schema, issuance, and validation are implemented in `packages/auth/src/token.ts`
> and `packages/db/src/schema/tokens.ts`. The JWT payload, scopes, and `tokens` table are live.
> Full migration (Phases B and C below) is planned.

### Current Problems

v2 has three separate auth mechanisms with inconsistent semantics:

1. **Session cookie** (`better-auth.session_token`) — for web browser sessions
2. **X-Daemon-Token header** — static shared secret for daemon-to-server communication
3. **WebSocket query param** — session token passed as `?token=` query string

These mechanisms have different lifetimes, validation paths, and workspace scoping rules. Adding a new service type (CLI, MCP server, integration webhook) requires a new auth mechanism.

### Unified Token Schema (E44-S01)

JWT payload: `{ sub, iss: 'fennec', aud, iat, exp, jti, scope[], wid, typ }`

Default scopes per token type:

- **session**: `user:read`, `user:write`, `workspace:read`
- **cli**: `cli:read`, `cli:write`, `cli:execute`
- **daemon**: `daemon:write`, `daemon:execute`
- **webhook**: `thread:read`

TTL per token type:

- **session**: 1 hour
- **cli**: 30 days
- **daemon**: 5 minutes
- **webhook**: 90 days

Token storage: `tokens` table (see `packages/db/src/schema/tokens.ts`). Raw tokens are SHA-256 hashed before storage; lookup is by hash.

### Scoped JWT Design

v3 replaces all three mechanisms with a single JWT standard. All tokens are JWTs signed with the same secret (`JWT_SECRET`), differentiated by their `scope` claim:

```typescript
interface FennecJWT {
  // Standard JWT claims
  iss: "fennec"; // Issuer
  iat: number; // Issued at (Unix timestamp)
  exp: number; // Expiration (Unix timestamp)
  jti: string; // JWT ID (for revocation)

  // Fennec claims
  sub: string; // Subject ID (userId, daemonId, etc.)
  scope: FennecTokenScope; // What this token can do
  workspaceId?: string; // Workspace scope (if applicable)
  projectId?: string; // Project scope (if applicable)
}

type FennecTokenScope =
  | "user:*" // Full user session (web browser)
  | "user:read" // Read-only user session
  | "daemon:*" // Daemon gateway to API server communication
  | "cli:*" // CLI tool session
  | "cli:read" // CLI read-only
  | "webhook:github" // GitHub webhook delivery
  | "mcp:*" // MCP server to Fennec API
  | "admin:*"; // Admin operations (internal only)
```

**Token lifetimes by scope:**

| Scope            | Lifetime | Renewable          | Revocable       |
| ---------------- | -------- | ------------------ | --------------- |
| `user:*`         | 24 hours | Yes (sliding)      | Yes             |
| `cli:*`          | 30 days  | Yes                | Yes             |
| `daemon:*`       | 1 hour   | Yes (auto-refresh) | Yes             |
| `mcp:*`          | 1 hour   | No                 | Yes             |
| `webhook:github` | N/A      | N/A                | N/A (HMAC-only) |
| `admin:*`        | 1 hour   | No                 | Yes             |

### Single Verification Middleware

All routes use the same `jwtMiddleware`:

```typescript
const jwtMiddleware = createMiddleware<JwtEnv>(async (c, next) => {
  // Extract token from: Authorization header, cookie, or ?token= query param
  const token = extractToken(c.req);

  if (!token) {
    return c.json({ error: { code: "UNAUTHORIZED" } }, 401);
  }

  // Verify signature + expiration
  const payload = await verifyJwt(token, process.env.JWT_SECRET!);

  // Check revocation list (Redis set: `revoked:${jti}`)
  if (await isRevoked(payload.jti)) {
    return c.json({ error: { code: "TOKEN_REVOKED" } }, 401);
  }

  // Scope-based route authorization
  const requiredScope = c.get("requiredScope") as FennecTokenScope;
  if (requiredScope && !scopeIncludes(payload.scope, requiredScope)) {
    return c.json({ error: { code: "INSUFFICIENT_SCOPE" } }, 403);
  }

  c.set("jwt", payload);
  c.set("userId", payload.sub);
  c.set("workspaceId", payload.workspaceId);
  await next();
});
```

### Token Lifecycle

**Issue:** `POST /api/auth/token` (scoped token factory)

```typescript
// Request
interface TokenRequest {
  grantType: "session_exchange" | "client_credentials" | "refresh";
  scope: FennecTokenScope;
  workspaceId?: string;
  projectId?: string;
  refreshToken?: string; // For "refresh" grant type
}

// Response
interface TokenResponse {
  accessToken: string; // JWT
  tokenType: "Bearer";
  expiresIn: number; // Seconds
  refreshToken?: string; // Only for user:* and cli:* scopes
  scope: FennecTokenScope;
}
```

**Verify:** All middleware calls `verifyJwt(token)` inline — no round-trip to auth server.

**Refresh:** `POST /api/auth/token/refresh` — accepts refresh token, returns new access token.

**Revoke:** `POST /api/auth/token/revoke` — adds JTI to Redis revocation set, TTL = token remaining lifetime.

**Introspect:** `GET /api/auth/token/introspect` — returns token claims (scope, expiry, subject) without revealing the secret.

### Migration Path

v3 auth is introduced alongside existing auth, then old mechanisms are deprecated:

**Phase A (SPR-23 E44-S01 to E44-S04):**

- Introduce JWT issuance endpoint
- Add `jwtMiddleware` as a secondary middleware (parallel to existing `authMiddleware`)
- New routes use JWT middleware; existing routes unchanged

**Phase B (SPR-23 E44-S05):**

- Daemon tokens migrated: daemon gateway requests short-lived `daemon:*` JWT at startup
- Static `DAEMON_SECRET` env var deprecated (still supported as fallback)

**Phase C (SPR-24):**

- Web browser sessions migrated: Better Auth session cookie replaced by `user:*` JWT in httpOnly cookie
- `BETTER_AUTH_SECRET` and Better Auth session flow deprecated
- Old `authMiddleware` removed
- WebSocket `?token=` param now accepts JWT (no change to client-side code)

### v3 Auth Route Matrix

| Route Pattern                    | Scope Required      | Notes                                     |
| -------------------------------- | ------------------- | ----------------------------------------- |
| `GET /api/health`                | None                | Public                                    |
| `POST /api/auth/token`           | None                | Token issuance (with valid session/creds) |
| `POST /api/auth/token/revoke`    | Any valid token     | Revoke self                               |
| `GET /api/auth/token/introspect` | Any valid token     | Inspect self                              |
| `POST /api/daemon-event`         | `daemon:*`          | Replaced X-Daemon-Token header            |
| `POST /api/webhooks/github`      | N/A (HMAC)          | GitHub HMAC verification (unchanged)      |
| `/api/ws/**`                     | `user:*` or `cli:*` | JWT in `?token=` param                    |
| `GET /api/**` (read)             | `user:read` minimum | Standard API routes                       |
| `POST/PUT/DELETE /api/**`        | `user:*`            | Mutating API routes                       |
| `/api/internal/**`               | `admin:*`           | Internal process-to-process communication |
