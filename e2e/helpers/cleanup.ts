import { test as base, type Page } from "@playwright/test";
import { type TestUser } from "./auth";
import { type TestWorkspace } from "./workspace";

interface TestFixtures {
  authenticatedPage: Page;
  testUser: TestUser;
  testWorkspaces: TestWorkspace[];
}

/**
 * Delete a workspace and all its resources
 */
export async function deleteWorkspace(
  page: Page,
  workspaceId: string,
): Promise<void> {
  const response = await page.request.delete(
    `http://localhost:3001/api/workspaces/${workspaceId}`,
  );

  // Ignore 404s - workspace might already be deleted
  if (!response.ok() && response.status() !== 404) {
    console.warn(
      `Failed to delete workspace ${workspaceId}: ${response.status()}`,
    );
  }
}

/**
 * Delete a user account (if supported by the API)
 * Note: This might require admin privileges or might not be exposed
 */
export async function deleteUser(page: Page, userId: string): Promise<void> {
  // Attempt to delete via API - this might not be exposed
  const response = await page.request.delete(
    `http://localhost:3001/api/users/${userId}`,
  );

  // Ignore errors - user deletion might not be implemented
  if (!response.ok() && response.status() !== 404) {
    console.warn(`Failed to delete user ${userId}: ${response.status()}`);
  }
}

/**
 * Clean up all test workspaces
 */
export async function cleanupWorkspaces(
  page: Page,
  workspaces: TestWorkspace[],
): Promise<void> {
  for (const workspace of workspaces) {
    await deleteWorkspace(page, workspace.id);
  }
}

/**
 * Extended test with automatic cleanup fixtures
 */
export const test = base.extend<TestFixtures>({
  testUser: async ({ page }, use) => {
    const testUser: TestUser = {
      name: "Test User",
      email: `test-${Date.now()}@example.com`,
      password: "password123",
    };
    await use(testUser);
    // Cleanup after test - sign out
    try {
      await page.context().clearCookies();
    } catch (error) {
      console.warn("Failed to clear cookies:", error);
    }
  },

  testWorkspaces: async ({ page }, use) => {
    const workspaces: TestWorkspace[] = [];
    await use(workspaces);
    // Cleanup after test - delete all created workspaces
    await cleanupWorkspaces(page, workspaces);
  },

  authenticatedPage: async ({ page, testUser }, use) => {
    // Create and sign in user before each test
    const { createTestUser } = await import("./auth");
    const user = await createTestUser(page, testUser);
    await use(page);
    // Cleanup is handled by testUser fixture
  },
});

export { expect } from "@playwright/test";
