# Technology Stack

**Analysis Date:** 2025-02-14

## Languages

**Primary:**

- TypeScript 5.8.2 - Used throughout all apps and packages
- JavaScript (ES2022, ESNext modules) - Runtime and build targets

**Secondary:**

- Bash - Docker setup, build scripts
- SQL - PostgreSQL schema and migrations (generated via Drizzle)

## Runtime

**Environment:**

- Node.js 20.0.0+ (specified in `packages/daemon/package.json`)
- pnpm 10.14.0 (package manager)

**Package Manager:**

- pnpm 10.14.0
- Lockfile: Present (pnpm-lock.yaml)
- Workspaces: Monorepo via pnpm workspaces configured in `pnpm-workspace.yaml`

## Frameworks

**Core UI:**

- Next.js 16.1.6 - Frontend framework (`apps/web`)
- React 19.2.3 - UI library
- React DOM 19.2.3 - DOM rendering

**Backend/API:**

- Hono 4.7.0 - Lightweight HTTP framework (`apps/api`)
- @hono/node-server 1.19.9 - Node.js adapter for Hono

**Data Management:**

- TanStack React Query 5.90.21 - Data fetching and caching (hooks in `apps/web/src/api/`)
- Drizzle ORM 0.43.1 - Type-safe SQL ORM
- postgres 3.4.5 - PostgreSQL client library

**Database:**

- PostgreSQL 17 (via docker-compose) - Primary relational database on port 5434
- Drizzle Kit 0.30.0 - Schema management and migrations

**Styling:**

- Tailwind CSS v4 - Utility-first CSS framework
- @tailwindcss/postcss 4 - PostCSS plugin for Tailwind
- Class Variance Authority 0.7.1 - CSS variant utility
- Tailwind Merge 2.6.1 - Merge Tailwind classes
- Next Themes 0.4.4 - Theme management (dark/light)

**Component Libraries:**

- Radix UI (multiple packages) - Headless component primitives
  - react-accordion, react-avatar, react-dialog, react-dropdown-menu, react-popover, react-progress, react-scroll-area, react-select, react-separator, react-slider, react-slot, react-switch, react-tabs, react-tooltip
- shadcn/ui - Pre-built Radix UI components (components.json config at `apps/web/`)
- lucide-react 0.468.0 - Icon library

**Authentication:**

- Better Auth 1.4.18 - Authentication framework with email/password and OAuth
  - GitHub OAuth support configured
  - Drizzle adapter for database integration

**Testing:**

- Vitest 4.0.18 - Unit and hook test runner (also 3.1.4 in api)
  - Environment: jsdom for React component testing
  - Setup file: `apps/web/src/__tests__/setup.ts`
- @testing-library/react 16.3.2 - React component testing utilities
- @testing-library/jest-dom 6.9.1 - DOM matchers
- @testing-library/user-event 14.6.1 - User interaction simulation
- Playwright 1.58.2 - E2E testing framework

**Build Tools:**

- Turbo 2.5.4 - Build system and task orchestrator
- tsup 8.0.0 - TypeScript bundler
- esbuild 0.24.0 - Fast JavaScript bundler (used for daemon bundling)
- tsx 4.20.0 - TypeScript executor for Node.js
- tsc (TypeScript) - Type checking

**Code Quality:**

- ESLint 9 - JavaScript linter
  - eslint-config-next 16.1.6 - Next.js specific rules
  - @typescript-eslint packages - TypeScript linting
- Prettier 3.5.3 - Code formatter
- lint-staged 15.4.3 - Run linters on staged files
- husky 9.1.7 - Git hooks management

**Developer Experience:**

- PostCSS 4 - CSS transformation
- Next Themes - Theme switching infrastructure
- dotenv-cli 11.0.0 - Environment variable loading
- concurrently 9.1.2 - Run multiple commands in parallel

**Utilities:**

- Zod 3.23.0 - TypeScript-first schema validation (in API, daemon, sandbox)
- nanoid 5.1.5 - Tiny, secure URL-friendly unique IDs (daemon, sandbox)
- strip-ansi 7.1.0 - Remove ANSI escape codes (daemon)
- execa 9.0.0 - Better subprocess execution (sandbox Docker provider)
- cmdk 1.1.1 - Command menu component
- clsx 2.1.1 - Utility for className concatenation
- recharts 3.7.0 - React charts library

## Key Dependencies

**Critical (No Alternatives):**

- better-auth 1.4.18 - Auth system, integrated with Drizzle and database
- drizzle-orm 0.43.1 - Database ORM, code generation via Drizzle Kit
- postgres 3.4.5 - PostgreSQL driver, required for Drizzle
- @hono/node-server 1.19.9 - Bridges Hono to Node.js server

**Infrastructure:**

- @e2b/code-interpreter 1.0.0 - E2B sandbox provider (devDependency in sandbox, optional at runtime)
- execa 9.0.0 - Shell command execution for Docker provider
- nanoid 5.0.0+ - ID generation for daemon and sandbox processes
- zod 3.23.0 - Input validation for daemon messages and sandbox operations

**Frontend State/Data:**

- @tanstack/react-query 5.90.21 - Centralized data fetching, caching, and synchronization

## Configuration

**Environment:**
Configuration via environment variables (see `.env.example`):

- `DATABASE_URL` - PostgreSQL connection string (required)
- `BETTER_AUTH_SECRET` - Session signing key (required)
- `BETTER_AUTH_URL` - Public auth server URL
- `NEXT_PUBLIC_APP_URL` - Frontend public URL
- `NEXT_PUBLIC_API_URL` - Backend API URL (for client-side requests)
- `NEXT_PUBLIC_USE_REAL_API` - Switch between real API and in-memory mock
- `GITHUB_CLIENT_ID` - GitHub OAuth client ID
- `GITHUB_CLIENT_SECRET` - GitHub OAuth client secret
- `CORS_ORIGIN` - CORS whitelist for API (defaults to `http://localhost:3000`)
- `DAEMON_SECRET` - Secret for daemon → API authentication
- `SANDBOX_PROVIDER` - Sandbox provider selection (docker, e2b, mock)
- `E2B_API_KEY` - E2B API key (if using E2B sandbox)
- `ANTHROPIC_API_KEY` - Anthropic API key for Claude integration (fallback for daemon)
- `IDLE_TIMEOUT_MS` - Sandbox idle timeout before hibernation

**Build Configuration:**

- `tsconfig.json` - Root TypeScript config with path aliases (`@fennec/*`)
- `turbo.json` - Turbo tasks and caching configuration
- `next.config.ts` - Next.js configuration with API rewrites
- `vitest.config.ts` - Vitest test configuration (`apps/web`)
- `drizzle.config.ts` - Drizzle ORM configuration with PostgreSQL dialect

**Code Quality Configuration:**

- `.prettierrc` - Prettier formatting config (prose wrap, MDX overrides)
- `eslint.config.mjs` - ESLint config using ESLint flat config system
- `.prettierignore` - Files to skip Prettier formatting
- `postcss.config.mjs` - PostCSS setup for Tailwind

## Platform Requirements

**Development:**

- Node.js 20.0.0 or higher
- pnpm 10.14.0
- Docker and Docker Compose (for PostgreSQL, Redis, sandbox container)
- Git

**Production:**

- Deployment target: Cloud sandboxes (Docker, E2B, Daytona) or Docker containers
- PostgreSQL 17+ database instance
- Node.js 20.0.0+ runtime
- Environment variables configured as specified above

**Sandbox Runtimes:**

- Docker (local/container-based)
- E2B Code Interpreter (cloud-based)
- Mock provider (testing)
- Daytona (future)

---

_Stack analysis: 2025-02-14_
