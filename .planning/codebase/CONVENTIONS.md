# Coding Conventions

**Analysis Date:** 2025-02-14

## Naming Patterns

**Files:**

- Component files: kebab-case (e.g., `sidebar.tsx`, `thread-list.tsx`, `workspace-selector.tsx`)
- Service files: kebab-case with descriptive names (e.g., `daemon-event.ts`, `sandbox-manager.ts`, `message-delivery.ts`)
- Type definition files: `.types.ts` suffix for dedicated type files (e.g., `delivery.types.ts`, `logger.types.ts`, `runtime.types.ts`)
- API hook files: flat names by domain (e.g., `thread.ts`, `workspace.ts`, `project.ts`) in `apps/web/src/api/`
- Route files: feature-scoped names (e.g., `thread-queue.ts`, `daemon-event.ts`, `sandbox.ts`) in `apps/api/src/routes/`

**Functions:**

- Prefixed with purpose: `use*` for React hooks (e.g., `useGetThreads`, `useCreateThread`, `useGetThread`)
- Prefixed with action verbs: `get*`, `create*`, `update*`, `delete*` for services (e.g., `getThreadById`, `createThread`, `updateTask`)
- Middleware and handlers: `*Middleware`, `*Handler` (e.g., `authMiddleware`, `handleError`)
- Private/internal utilities: no prefix but clearly scoped (e.g., `getAccentFromWorkspace`, `hexToOklchTint`)

**Variables & Constants:**

- camelCase for local variables and function parameters
- UPPER_SNAKE_CASE for constants (e.g., `NAV_ITEMS`, `SETTINGS_ITEM`, `DEFAULT_RETRY_CONFIG`)
- Unused parameters marked with `_` prefix (ESLint rule: `argsIgnorePattern: "^_"`)

**Types:**

- PascalCase for interface and type names (e.g., `AuthEnv`, `AppError`, `MessageDeliveryEntry`, `MockProvider`)
- Suffix `Error` for error classes (e.g., `NotFoundError`, `ValidationError`, `ConflictError`)
- Prefix `I` for interfaces defining contracts (e.g., `IDaemonRuntime`, `ISandboxSession`)

## Code Style

**Formatting:**

- Prettier v3.5.3 configured with default settings
- `proseWrap: "preserve"` for markdown
- `printWidth: 200` for MDX files
- Run via `pnpm format` or automatically on commit via lint-staged

**Linting:**

- ESLint v9 with Next.js web vitals and TypeScript rules
- Configuration file: `apps/web/eslint.config.mjs` (flat config format)
- Rule: `@typescript-eslint/no-unused-vars` with `argsIgnorePattern: "^_"` for underscore-prefixed unused parameters
- Command: `pnpm lint` and `pnpm lint:fix`

## Import Organization

**Order:**

1. Third-party imports (`react`, `next`, `hono`, etc.)
2. Monorepo package imports (from `@fennec/*`)
3. Relative imports (from `..` or `.`)
4. Type imports (`import type { ... }`)

**Path Aliases:**

- `@/*` for app-local imports in `apps/web/` (e.g., `@/api/thread`, `@/components/sidebar`, `@/lib/utils`)
- `@fennec/db` for database package
- `@fennec/types` for shared types
- `@fennec/sandbox` for sandbox provider
- `@fennec/auth` for auth package
- `@fennec/realtime` for realtime utilities
- `@fennec/utils` for shared utilities
- `@fennec/daemon` for daemon package

**Barrel Files:**

- Each package exports via `src/index.ts`
- Some packages have multiple export paths (e.g., `@fennec/daemon`, `@fennec/daemon/shared`)

## Error Handling

**Patterns:**

- Custom error classes extending `AppError` base class (`apps/api/src/lib/errors.ts`)
- Error hierarchy: `AppError` (base) → `NotFoundError`, `ValidationError`, `ConflictError`
- Each custom error includes `statusCode`, `message`, and optional `code` property
- API routes wrap service calls in try-catch, delegating to `handleError` middleware
- Error handler distinguishes between `AppError` (controlled) and unhandled errors

**Example:**

```typescript
// apps/api/src/lib/errors.ts
export class AppError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public code?: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

// Usage in route
try {
  const data = await threadService.getThreadById({ db, threadId: id });
  return c.json({ data });
} catch (err) {
  return handleError(err as Error, c);
}
```

## Logging

**Framework:** `console` (direct usage in services and middleware)

**Patterns:**

- Error logging in error handler: `console.error("Unhandled error:", err)`
- Debug logs in delivery and retry logic (not production-critical)
- Custom logger interface in daemon (`IDaemonRuntime.logger` with `info`, `error`, `warn`, `debug` methods)

## Comments

**When to Comment:**

- JSDoc for exported functions and types in packages (e.g., daemon, sandbox)
- Inline section markers for code organization: `// ─── Section Name ───────`
- Markdown comments for API route purposes (e.g., `/** POST /thread-queue/process/:workspaceId */`)

**JSDoc/TSDoc:**

- Used in packages with multiple export patterns (e.g., `@fennec/daemon`)
- Describes parameter types, return values, and behavior
- Not required for internal service functions (type system covers this)

## Function Design

**Size:**

- API routes kept thin (3-15 lines): extract business logic to services
- Services contain core logic and are testable in isolation
- React hooks wrap TanStack Query calls and return memoized object with consistent shape

**Parameters:**

- Services use object parameters (single destructured argument) for testability: `{ db, projectId, status }`
- React hooks accept primitive parameters directly
- API routes extract params via `c.req.param()` and `c.req.query()`

**Return Values:**

- React hooks return memoized object with consistent pattern: `{ resource, resourceLoading, resourceError, resourceValidating, resourceEmpty }`
- Services return typed data or custom errors (no null returns, throw errors instead)
- API routes return JSON via `c.json()` with `{ data: T }` or `{ error: { code, message } }` structure

## Module Design

**Exports:**

- Default export for single primary export (e.g., `export default router`)
- Named exports for utilities and multiple related exports (e.g., `export { AppError, NotFoundError, ValidationError }`)

**File Structure:**

- `apps/web/src/api/` - One file per domain (thread.ts, workspace.ts, project.ts, etc.)
- `apps/api/src/routes/` - One file per feature group
- `apps/api/src/services/` - Business logic, one file per domain; shared types in `types.ts`
- `apps/api/src/middleware/` - Auth and error handling
- `apps/api/src/lib/` - Database connection, errors, utilities

## Strict TypeScript

**Compiler Options:**

- `strict: true` - All strict mode checks enabled
- `forceConsistentCasingInFileNames: true`
- `isolatedModules: true`
- `skipLibCheck: true`
- `declaration: true` and `declarationMap: true` for all packages

**Type Safety Practices:**

- Types defined in `*.types.ts` files, separate from implementation
- No `any` type usage; use generics or `unknown` with type guards
- Database operations fully typed via Drizzle ORM
- Service functions accept typed parameters, return typed data

---

_Convention analysis: 2025-02-14_
