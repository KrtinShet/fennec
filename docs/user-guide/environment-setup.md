# Environment Setup

## Required Environment Variables

| Variable             | Description                  | Example                                        |
| -------------------- | ---------------------------- | ---------------------------------------------- |
| `DATABASE_URL`       | PostgreSQL connection string | `postgresql://user:pass@localhost:5434/fennec` |
| `BETTER_AUTH_SECRET` | Secret for session signing   | Random 32+ char string                         |
| `BETTER_AUTH_URL`    | Auth callback base URL       | `http://localhost:8889`                        |

## Optional Environment Variables

| Variable                    | Description                   | Default                      |
| --------------------------- | ----------------------------- | ---------------------------- |
| `NODE_ENV`                  | Environment mode              | `development`                |
| `CORS_ORIGIN`               | Allowed CORS origin           | `http://localhost:3000`      |
| `LOG_LEVEL`                 | Logging verbosity             | `debug` (dev), `info` (prod) |
| `SENTRY_DSN`                | Sentry error tracking DSN     | —                            |
| `GITHUB_CLIENT_ID`          | GitHub OAuth app client ID    | —                            |
| `GITHUB_CLIENT_SECRET`      | GitHub OAuth app secret       | —                            |
| `GITHUB_APP_ID`             | GitHub App ID for repo access | —                            |
| `GITHUB_APP_PRIVATE_KEY`    | GitHub App private key (PEM)  | —                            |
| `GITHUB_APP_WEBHOOK_SECRET` | Webhook signature secret      | —                            |
| `REDIS_URL`                 | Redis connection string       | `redis://localhost:6381`     |

## Local Development Setup

### Prerequisites

- Node.js 20+
- pnpm 9+
- Docker (for PostgreSQL and Redis)

### Steps

```bash
# 1. Clone and install
git clone <repo-url> && cd fennec-v2
pnpm install

# 2. Start infrastructure
docker compose up -d    # PostgreSQL (5434), Redis (6381)

# 3. Configure environment
cp .env.example .env
# Edit .env with your values

# 4. Push database schema
pnpm db:push

# 5. Start development servers
pnpm dev                # Web (:3000), API (:8889)
```

### Verifying Setup

```bash
# API health check
curl http://localhost:8889/api/health

# Database readiness
curl http://localhost:8889/api/ready

# Web app
open http://localhost:3000
```

## MCP Configuration

Model Context Protocol (MCP) allows agents to access external tools and data sources.

Configure MCP servers in your workspace settings:

1. Navigate to **Settings > MCP Servers**
2. Add server URL and authentication
3. Available tools will appear in agent capabilities

## Troubleshooting

| Issue                    | Solution                                                  |
| ------------------------ | --------------------------------------------------------- |
| DB connection failed     | Verify `docker compose up -d` and `DATABASE_URL`          |
| Auth errors              | Ensure `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` are set |
| GitHub OAuth not working | Verify `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`      |
| Port conflicts           | Check nothing else is on ports 3000, 3001, 5434, 6381     |
