# E2E Testing Infrastructure

This directory contains Playwright-based end-to-end tests for Fennec v2.

## Structure

```
e2e/
├── helpers/              # Test utilities and fixtures
│   ├── auth.ts          # Authentication helpers (signup, signin, session management)
│   ├── workspace.ts     # Workspace/project/thread factory functions
│   └── cleanup.ts       # Cleanup fixtures for automatic test data cleanup
├── journeys/            # User journey tests
│   ├── signup-to-thread.spec.ts      # Complete signup → workspace → thread flow
│   ├── skills-management.spec.ts     # Skills CRUD operations
│   ├── flow-execution.spec.ts        # Flow creation and execution
│   └── settings-navigation.spec.ts   # Settings tabs navigation
├── auth.spec.ts         # Basic authentication tests
├── navigation.spec.ts   # Navigation and routing tests
├── chat.spec.ts         # Chat functionality tests
├── crud-pages.spec.ts   # CRUD page tests
└── api-crud.spec.ts     # API endpoint tests
```

## Running Tests

```bash
# Run all E2E tests
pnpm test:e2e

# Run specific test file
pnpm test:e2e journeys/signup-to-thread.spec.ts

# Run in headed mode (see browser)
pnpm test:e2e --headed

# Run with UI mode
pnpm test:e2e --ui

# Debug a specific test
pnpm test:e2e --debug journeys/skills-management.spec.ts
```

## Prerequisites

Before running E2E tests, ensure:

1. **Services are running:**

   ```bash
   docker compose up -d  # PostgreSQL + Redis
   pnpm dev              # Web (3000) + API (3001)
   ```

2. **Database is migrated:**
   ```bash
   pnpm db:push
   ```

## Writing Tests

### Using Helpers

```typescript
import { test, expect } from "@playwright/test";
import { createTestUser, signUpViaUI } from "../helpers/auth";
import { createTestWorkspace, createTestProject } from "../helpers/workspace";

test("my test", async ({ page }) => {
  // Create user via API
  const user = await createTestUser(page, {
    email: `test-${Date.now()}@example.com`,
  });

  // Create workspace
  const workspace = await createTestWorkspace(page, {
    name: "Test Workspace",
  });

  // Create project
  const project = await createTestProject(page, workspace.id);

  // Your test logic...

  // Cleanup
  await page.request.delete(
    `http://localhost:3001/api/workspaces/${workspace.id}`,
  );
});
```

### Using Cleanup Fixtures

```typescript
import { test, expect } from "../helpers/cleanup";

test("my test with auto cleanup", async ({
  authenticatedPage,
  testWorkspaces,
}) => {
  // authenticatedPage is already signed in
  // testWorkspaces array will be cleaned up automatically after test

  const workspace = await createTestWorkspace(authenticatedPage);
  testWorkspaces.push(workspace);

  // Your test logic...
  // No manual cleanup needed!
});
```

## Helper Functions

### Auth Helpers (`helpers/auth.ts`)

- `createTestUser(page, user?)` - Create and sign up a new user via API
- `signIn(page, user)` - Sign in existing user via API
- `signInViaUI(page, user)` - Sign in via UI (for testing login flow)
- `signUpViaUI(page, user)` - Sign up via UI (for testing signup flow)
- `createAuthenticatedContext(context, user)` - Set session cookie on context
- `signOut(page)` - Sign out current user

### Workspace Helpers (`helpers/workspace.ts`)

- `createTestWorkspace(page, data?)` - Create workspace via API
- `createTestProject(page, workspaceId, data?)` - Create project via API
- `createTestThread(page, workspaceId, data?)` - Create thread via API
- `createTestSkill(page, workspaceId, data?)` - Create skill via API
- `createTestFlow(page, projectId, data?)` - Create flow via API
- `createTestWorkspaceWithResources(page, options?)` - Create workspace with all resources in one call

### Cleanup Helpers (`helpers/cleanup.ts`)

- `deleteWorkspace(page, workspaceId)` - Delete workspace and all resources
- `deleteUser(page, userId)` - Delete user account
- `cleanupWorkspaces(page, workspaces[])` - Delete multiple workspaces
- Extended `test` fixture with `authenticatedPage`, `testUser`, `testWorkspaces`

## Journey Tests

Journey tests simulate complete user workflows from start to finish:

1. **Signup to Thread** - Tests the complete onboarding flow
2. **Skills Management** - Tests creating, viewing, editing, and deleting skills
3. **Flow Execution** - Tests flow creation, triggering, and viewing run history
4. **Settings Navigation** - Tests all settings tabs and interactions

## Best Practices

1. **Use unique identifiers** - Add timestamps to test data to avoid collisions:

   ```typescript
   email: `test-${Date.now()}@example.com`;
   ```

2. **Clean up after tests** - Always delete created resources:

   ```typescript
   await page.request.delete(
     `http://localhost:3001/api/workspaces/${workspace.id}`,
   );
   ```

3. **Use API for setup** - Create test data via API, test UI interactions:

   ```typescript
   // Setup via API
   const workspace = await createTestWorkspace(page);

   // Test UI
   await page.goto(`/workspaces/${workspace.slug}`);
   await page.locator('button:has-text("New Project")').click();
   ```

4. **Use flexible selectors** - Chain multiple selector strategies:

   ```typescript
   const button = page
     .locator('[data-testid="submit"]')
     .or(page.locator('button:has-text("Submit")'))
     .or(page.locator('button[type="submit"]'));
   ```

5. **Handle timing gracefully** - Use `waitFor`, `toBeVisible({ timeout })`:
   ```typescript
   await page
     .locator('text="Success"')
     .waitFor({ state: "visible", timeout: 5000 });
   ```

## CI Integration

Tests run in CI via the `test:e2e` script. Ensure:

- Services are started before tests
- Database is seeded with test data if needed
- Tests clean up after themselves

## Troubleshooting

**Tests fail with "Connection refused"**

- Ensure `pnpm dev` is running (web on :3000, api on :3001)

**Tests fail with database errors**

- Run `pnpm db:push` to sync schema
- Check PostgreSQL is running: `docker compose ps`

**Flaky tests**

- Increase timeouts for slow operations
- Use `waitFor` instead of fixed delays
- Check network tab in headed mode (`--headed`)

**Tests don't clean up**

- Use cleanup fixtures or manual cleanup in afterEach
- Check API routes support DELETE operations
