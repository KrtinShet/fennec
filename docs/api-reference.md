# Fennec API Reference

Base URL: `http://localhost:8889/api` (direct) or `http://localhost:3000/api` (via Next.js proxy)

All authenticated endpoints require a `better-auth.session_token` cookie.

---

## Public Endpoints

### Health Check

```
GET /api/health
```

Returns server status, uptime, and version.

**Response:**

```json
{
  "status": "ok",
  "uptime": 1234.56,
  "version": "0.1.0"
}
```

### Readiness Check

```
GET /api/ready
```

Verifies database connectivity. Returns 503 if unhealthy.

**Response:**

```json
{
  "status": "ok",
  "dependencies": {
    "database": { "status": "ok", "latencyMs": 2 }
  }
}
```

### Prometheus Metrics

```
GET /api/metrics
```

Returns metrics in Prometheus text exposition format. Includes request counts, latency histograms, error rates, and active request gauges.

### Authentication

```
POST /api/auth/sign-up/email
```

**Body:**

```json
{
  "name": "Test User",
  "email": "test@example.com",
  "password": "password123"
}
```

```
POST /api/auth/sign-in/email
```

**Body:**

```json
{
  "email": "test@example.com",
  "password": "password123"
}
```

**Response:** Sets `better-auth.session_token` cookie.

```
GET /api/auth/get-session
```

Returns current session info. Requires session cookie.

```
GET /api/auth/ok
```

Health check for auth service.

---

## Workspaces

### List Workspaces

```
GET /api/workspaces
```

### Create Workspace

```
POST /api/workspaces
```

**Body:**

```json
{
  "name": "My Workspace",
  "slug": "my-workspace",
  "description": "Optional description"
}
```

### Get Workspace

```
GET /api/workspaces/:id
```

### Update Workspace

```
PUT /api/workspaces/:id
```

### Delete Workspace

```
DELETE /api/workspaces/:id
```

---

## Projects

### List Projects

```
GET /api/projects?workspaceId=<uuid>
```

### Create Project

```
POST /api/projects
```

**Body:**

```json
{
  "workspaceId": "<uuid>",
  "name": "My Project",
  "description": "Optional description",
  "repositoryId": "<uuid>"
}
```

### Get Project

```
GET /api/projects/:id
```

### Update Project

```
PUT /api/projects/:id
```

### Delete Project

```
DELETE /api/projects/:id
```

---

## Threads

### List Threads

```
GET /api/threads?projectId=<uuid>
```

### Create Thread

```
POST /api/threads
```

**Body:**

```json
{
  "projectId": "<uuid>",
  "title": "Thread title",
  "message": "Initial message content"
}
```

### Get Thread

```
GET /api/threads/:id
```

### Get Thread Messages

```
GET /api/threads/:id/messages
```

### Send Message

```
POST /api/threads/:id/messages
```

**Body:**

```json
{
  "content": "Follow-up message"
}
```

### Stop Thread

```
POST /api/threads/:id/stop
```

---

## Tasks

### List Tasks

```
GET /api/tasks?projectId=<uuid>
```

### Create Task

```
POST /api/tasks
```

**Body:**

```json
{
  "projectId": "<uuid>",
  "threadId": "<uuid>",
  "title": "Task title",
  "description": "Task description"
}
```

### Get Task

```
GET /api/tasks/:id
```

### Update Task

```
PUT /api/tasks/:id
```

---

## Sprints

### List Sprints

```
GET /api/sprints?projectId=<uuid>
```

### Create Sprint

```
POST /api/sprints
```

### Update Sprint

```
PUT /api/sprints/:id
```

---

## Repositories

### List Repositories

```
GET /api/repositories?workspaceId=<uuid>
```

### Create Repository

```
POST /api/repositories
```

**Body:**

```json
{
  "workspaceId": "<uuid>",
  "name": "repo-name",
  "url": "https://github.com/owner/repo",
  "provider": "github"
}
```

---

## GitHub Integration

### List GitHub Repos

```
GET /api/github/repos?installationId=<id>
```

Returns repositories accessible via the Fennec GitHub App installation.

### GitHub Webhook

```
POST /api/github-webhook
```

Receives GitHub App webhook events (push, PR, issues). Authenticated via webhook signature.

---

## Billing & Subscriptions

### Get Subscription

```
GET /api/billing/subscription?workspaceId=<uuid>
```

**Response:**

```json
{
  "data": {
    "tier": "free",
    "status": "active",
    "limits": {
      "threadsPerMonth": 5,
      "workspaces": 1,
      "usageBased": false,
      "teamMembers": 1
    },
    "features": ["5 threads/month", "1 workspace", "Community support"],
    "subscription": null
  }
}
```

### Create Checkout Session

```
POST /api/billing/checkout
```

**Body:**

```json
{
  "priceId": "price_xxx",
  "workspaceId": "<uuid>",
  "successUrl": "https://...",
  "cancelUrl": "https://..."
}
```

Returns a Stripe checkout URL. Requires STRIPE_SECRET_KEY.

### Create Portal Session

```
POST /api/billing/portal
```

**Body:**

```json
{
  "workspaceId": "<uuid>"
}
```

### Stripe Webhook

```
POST /api/billing/webhook
```

Handles Stripe events: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_failed`.

---

## Credits

### Get Credit Balance

```
GET /api/credits/balance
```

**Response:**

```json
{
  "data": {
    "userId": "...",
    "balance": 100,
    "autoReloadEnabled": false,
    "autoReloadThreshold": 10,
    "autoReloadAmount": 100,
    "recentTransactions": [...]
  }
}
```

### Purchase Credits

```
POST /api/credits/purchase
```

**Body:**

```json
{
  "packageId": "credits_100"
}
```

Available packages: `credits_100` ($10), `credits_500` ($40), `credits_1000` ($70).

### Update Auto-Reload Settings

```
PUT /api/credits/auto-reload
```

**Body:**

```json
{
  "enabled": true,
  "threshold": 10,
  "amount": 100
}
```

---

## Usage Reports

### Get Usage Report

```
GET /api/usage/report?workspaceId=<uuid>&startDate=2024-01-01&endDate=2024-01-31&granularity=day
```

**Response:**

```json
{
  "data": {
    "totalTokens": 50000,
    "totalCostUsd": 5.00,
    "taskCount": 12,
    "avgCostPerTask": 0.42,
    "timeSeries": [...],
    "breakdown": []
  }
}
```

Granularity options: `day`, `week`, `month`.

---

## Onboarding

### Get Onboarding Status

```
GET /api/onboarding/status
```

**Response:**

```json
{
  "data": {
    "completedSteps": ["create_workspace"],
    "skippedSteps": [],
    "dismissed": false,
    "completedAt": null,
    "totalSteps": 4,
    "steps": [
      "create_workspace",
      "connect_github",
      "create_project",
      "create_thread"
    ]
  }
}
```

### Complete Onboarding Step

```
POST /api/onboarding/complete-step
```

**Body:**

```json
{
  "step": "create_workspace"
}
```

### Skip Onboarding Step

```
POST /api/onboarding/skip-step
```

**Body:**

```json
{
  "step": "connect_github"
}
```

### Dismiss Onboarding

```
POST /api/onboarding/dismiss
```

---

## Admin

### Admin Health

```
GET /api/admin/health
```

Returns system health including database status, latency, and all collected metrics. Requires authentication.

### Admin Dashboard

```
GET /api/admin/dashboard
```

Returns aggregated system metrics for the admin UI: memory usage, request stats, database health.

---

## Environments

### List Environments

```
GET /api/environments?projectId=<uuid>
```

### Create Environment

```
POST /api/environments
```

### Update Environment

```
PUT /api/environments/:id
```

### Delete Environment

```
DELETE /api/environments/:id
```

---

## Sandbox Management

### Get Sandbox Status

```
GET /api/sandbox/:threadId/status
```

### Provision Sandbox

```
POST /api/sandbox/:threadId/provision
```

---

## WebSocket

### WebSocket Connection

```
ws://localhost:8889/api/ws/:channel
```

Channels follow the pattern: `thread:<threadId>`, `workspace:<workspaceId>`.

### WebSocket Health

```
GET /api/ws/health
```

Returns current connection count and active channels.

---

## Error Response Format

All errors follow a consistent format:

```json
{
  "error": {
    "code": "NOT_FOUND",
    "message": "Resource not found: abc-123"
  }
}
```

Common error codes:

- `UNAUTHORIZED` (401) — Missing or invalid session
- `VALIDATION_ERROR` (400) — Invalid request data
- `NOT_FOUND` (404) — Resource not found
- `CONFLICT` (409) — Resource already exists
- `INTERNAL_ERROR` (500) — Unexpected server error

## Environment Variables

| Variable                | Required | Description                                          |
| ----------------------- | -------- | ---------------------------------------------------- |
| `DATABASE_URL`          | Yes      | PostgreSQL connection string                         |
| `BETTER_AUTH_SECRET`    | Yes      | Auth encryption secret                               |
| `BETTER_AUTH_URL`       | Yes      | Base URL for auth callbacks                          |
| `STRIPE_SECRET_KEY`     | No       | Stripe API key (billing features)                    |
| `STRIPE_WEBHOOK_SECRET` | No       | Stripe webhook signature secret                      |
| `SENTRY_DSN`            | No       | Sentry error tracking DSN                            |
| `GITHUB_CLIENT_ID`      | No       | GitHub OAuth app client ID                           |
| `GITHUB_CLIENT_SECRET`  | No       | GitHub OAuth app client secret                       |
| `CORS_ORIGIN`           | No       | Allowed CORS origin (default: http://localhost:3000) |
| `LOG_LEVEL`             | No       | Logging level: debug, info, warn, error              |
