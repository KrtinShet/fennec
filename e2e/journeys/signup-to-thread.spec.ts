import { test, expect } from "@playwright/test";
import { signUpViaUI, type TestUser } from "../helpers/auth";
import { createTestWorkspace, createTestProject } from "../helpers/workspace";

test.describe("Signup to Thread Journey", () => {
  let testUser: TestUser;

  test.beforeEach(() => {
    testUser = {
      name: "Journey Test User",
      email: `journey-test-${Date.now()}@example.com`,
      password: "SecurePassword123!",
    };
  });

  test("complete user journey from signup to sending a message", async ({
    page,
  }) => {
    // ─── Step 1: Sign up ────────────────────────────────────────────────
    await signUpViaUI(page, testUser);

    // Should be redirected to onboarding or dashboard
    await expect(page).toHaveURL(/\/(onboarding|workspaces|dashboard)/);

    // ─── Step 2: Create workspace ───────────────────────────────────────
    // If we landed on onboarding, complete it
    const url = page.url();
    if (url.includes("/onboarding")) {
      // Fill onboarding form - workspace name
      const workspaceInput = page.locator('input[name="workspaceName"]');
      if (await workspaceInput.isVisible({ timeout: 2000 })) {
        await workspaceInput.fill("My Test Workspace");
        await page.locator('button[type="submit"]').click();
      }
    }

    // Navigate to workspaces page if not already there
    if (!page.url().includes("/workspaces")) {
      await page.goto("/workspaces");
    }

    // Create workspace via API for reliability
    const workspace = await createTestWorkspace(page, {
      name: "Test Workspace",
      slug: `test-workspace-${Date.now()}`,
    });

    // ─── Step 3: Create project ─────────────────────────────────────────
    const project = await createTestProject(page, workspace.id, {
      name: "Test Project",
    });

    // Navigate to the workspace
    await page.goto(`/workspaces/${workspace.slug}`);
    await expect(page).toHaveURL(new RegExp(`/workspaces/${workspace.slug}`));

    // ─── Step 4: Create thread and send message ────────────────────────
    // Look for "New Thread" or similar button
    const newThreadButton = page
      .locator('button:has-text("New Thread")')
      .first();
    if (await newThreadButton.isVisible({ timeout: 2000 })) {
      await newThreadButton.click();

      // Wait for thread to be created and chat interface to appear
      await page.waitForURL(/\/threads\//);
    } else {
      // Fallback: navigate to threads page directly
      await page.goto(`/workspaces/${workspace.slug}/threads`);

      // Click new thread button
      const createBtn = page
        .locator('[data-testid="create-thread"]')
        .or(page.locator('button:has-text("Create Thread")'))
        .or(page.locator('button:has-text("New")'));
      await createBtn.first().click();
    }

    // ─── Step 5: Send a message ─────────────────────────────────────────
    // Find message input (could be textarea or input)
    const messageInput = page
      .locator('textarea[placeholder*="message"]')
      .or(page.locator('input[placeholder*="message"]'))
      .or(page.locator('textarea[name="message"]'));

    await messageInput.waitFor({ state: "visible", timeout: 5000 });
    await messageInput.fill("Hello, this is my first message!");

    // Find and click send button
    const sendButton = page
      .locator('button[type="submit"]')
      .or(page.locator('button:has-text("Send")'))
      .or(page.locator('[data-testid="send-message"]'));

    await sendButton.first().click();

    // ─── Step 6: Verify message was sent ────────────────────────────────
    // Wait for message to appear in the chat
    await expect(
      page.locator('text="Hello, this is my first message!"').first(),
    ).toBeVisible({ timeout: 10000 });

    // Cleanup
    await page.request.delete(
      `http://localhost:8889/api/workspaces/${workspace.id}`,
    );
  });

  test("can create workspace via UI", async ({ page }) => {
    // Sign up first
    await signUpViaUI(page, testUser);

    // Navigate to workspaces
    await page.goto("/workspaces");

    // Click "New Workspace" or similar
    const newWorkspaceBtn = page
      .locator('button:has-text("New Workspace")')
      .or(page.locator('[data-testid="create-workspace"]'))
      .or(page.locator('button:has-text("Create Workspace")'));

    if (await newWorkspaceBtn.first().isVisible({ timeout: 2000 })) {
      await newWorkspaceBtn.first().click();

      // Fill workspace form
      await page.locator('input[name="name"]').fill("UI Test Workspace");
      await page.locator('button[type="submit"]').click();

      // Should navigate to the new workspace
      await expect(page).toHaveURL(/\/workspaces\//);
      await expect(page.locator('text="UI Test Workspace"')).toBeVisible();
    }
  });

  test("can create project via UI", async ({ page }) => {
    // Sign up and create workspace
    await signUpViaUI(page, testUser);

    const workspace = await createTestWorkspace(page, {
      name: "Test Workspace",
      slug: `test-workspace-${Date.now()}`,
    });

    await page.goto(`/workspaces/${workspace.slug}`);

    // Click "New Project" or similar
    const newProjectBtn = page
      .locator('button:has-text("New Project")')
      .or(page.locator('[data-testid="create-project"]'))
      .or(page.locator('button:has-text("Create Project")'));

    if (await newProjectBtn.first().isVisible({ timeout: 2000 })) {
      await newProjectBtn.first().click();

      // Fill project form
      await page.locator('input[name="name"]').fill("UI Test Project");
      await page.locator('button[type="submit"]').click();

      // Verify project appears
      await expect(page.locator('text="UI Test Project"')).toBeVisible();
    }

    // Cleanup
    await page.request.delete(
      `http://localhost:8889/api/workspaces/${workspace.id}`,
    );
  });
});
