import { test, expect } from "@playwright/test";
import { createTestUser } from "../helpers/auth";
import { createTestWorkspace } from "../helpers/workspace";

test.describe("Settings Navigation Journey", () => {
  test("navigate through all settings tabs", async ({ page }) => {
    // ─── Setup: Create authenticated user and workspace ────────────────
    const user = await createTestUser(page, {
      email: `settings-nav-${Date.now()}@example.com`,
    });

    const workspace = await createTestWorkspace(page, {
      name: "Settings Test Workspace",
      slug: `settings-test-${Date.now()}`,
    });

    // ─── Navigate to settings ───────────────────────────────────────────
    await page.goto("/settings");
    await expect(page).toHaveURL(/\/settings/);

    // Verify settings header is visible
    await expect(page.locator('h1:has-text("Settings")')).toBeVisible();

    // ─── Test each settings tab ─────────────────────────────────────────

    // 1. Workspace tab (default)
    const workspaceTab = page.locator('button[data-value="workspace"]');
    await workspaceTab.click();
    await expect(page.locator('text="AI Model Default"')).toBeVisible();
    await expect(page.locator('text="Budget Controls"')).toBeVisible();

    // 2. AI & Agents tab
    const aiTab = page.locator('button[data-value="ai"]');
    await aiTab.click();
    await expect(page.locator('text="Default Model"')).toBeVisible();
    await expect(page.locator('text="Default Agent Harness"')).toBeVisible();

    // 3. Skills tab
    const skillsTab = page.locator('button[data-value="skills"]');
    await skillsTab.click();
    await expect(page.locator('h3:has-text("Skills")')).toBeVisible();

    // 4. Knowledge tab
    const knowledgeTab = page.locator('button[data-value="knowledge"]');
    await knowledgeTab.click();
    await expect(page.locator('text="Knowledge Base"')).toBeVisible();

    // 5. Integrations tab
    const integrationsTab = page.locator('button[data-value="integrations"]');
    await integrationsTab.click();
    // Just verify tab content loads
    await expect(
      page.locator('button[data-value="integrations"]'),
    ).toHaveAttribute("data-state", "active");

    // 6. Project tab
    const projectTab = page.locator('button[data-value="project"]');
    await projectTab.click();
    await expect(page.locator('text="Linked Repositories"')).toBeVisible();
    await expect(page.locator('text="Agent Configuration"')).toBeVisible();

    // 7. Global tab
    const globalTab = page.locator('button[data-value="global"]');
    await globalTab.click();
    await expect(page.locator('text="API Keys"')).toBeVisible();
    await expect(page.locator('text="Anthropic API Key"')).toBeVisible();
    await expect(page.locator('text="OpenAI API Key"')).toBeVisible();

    // 8. Billing tab
    const billingTab = page.locator('button[data-value="billing"]');
    await billingTab.click();
    await expect(page.locator('button[data-value="billing"]')).toHaveAttribute(
      "data-state",
      "active",
    );

    // 9. Account tab
    const accountTab = page.locator('button[data-value="account"]');
    await accountTab.click();
    await expect(page.locator('button[data-value="account"]')).toHaveAttribute(
      "data-state",
      "active",
    );

    // Cleanup
    await page.request.delete(
      `http://localhost:8889/api/workspaces/${workspace.id}`,
    );
  });

  test("workspace settings are editable", async ({ page }) => {
    // ─── Setup ──────────────────────────────────────────────────────────
    const user = await createTestUser(page, {
      email: `settings-edit-${Date.now()}@example.com`,
    });

    const workspace = await createTestWorkspace(page, {
      name: "Settings Edit Workspace",
      slug: `settings-edit-${Date.now()}`,
    });

    // ─── Navigate to workspace settings ─────────────────────────────────
    await page.goto("/settings");
    await page.locator('button[data-value="workspace"]').click();

    // ─── Test budget controls ───────────────────────────────────────────
    // Daily budget slider
    const dailyBudgetInput = page.locator('input[type="number"]').first();
    await dailyBudgetInput.fill("25");

    // Wait for save/toast (settings should auto-save)
    await expect(page.locator('text="saved"').first()).toBeVisible({
      timeout: 3000,
    });

    // ─── Test workspace color ───────────────────────────────────────────
    // Click a different accent color
    const colorButtons = page.locator('button[style*="background-color"]');
    const secondColor = colorButtons.nth(1);
    await secondColor.click();

    await expect(page.locator('text="saved"').first()).toBeVisible({
      timeout: 3000,
    });

    // ─── Test environment variables ─────────────────────────────────────
    // Click "Add" button for env vars
    const addEnvVarBtn = page.locator('button:has-text("Add")').first();
    await addEnvVarBtn.click();

    // Fill in env var
    const envKeyInput = page.locator('input[placeholder="KEY"]').last();
    const envValueInput = page.locator('input[placeholder="value"]').last();

    await envKeyInput.fill("TEST_KEY");
    await envValueInput.fill("test_value");

    // Save env vars
    await page.locator('button:has-text("Save Variables")').click();
    await expect(
      page.locator('text="Environment variables saved"'),
    ).toBeVisible({
      timeout: 3000,
    });

    // Cleanup
    await page.request.delete(
      `http://localhost:8889/api/workspaces/${workspace.id}`,
    );
  });

  test("notification preferences can be toggled", async ({ page }) => {
    // ─── Setup ──────────────────────────────────────────────────────────
    const user = await createTestUser(page, {
      email: `settings-notif-${Date.now()}@example.com`,
    });

    const workspace = await createTestWorkspace(page, {
      name: "Settings Notif Workspace",
      slug: `settings-notif-${Date.now()}`,
    });

    // ─── Navigate to workspace settings ─────────────────────────────────
    await page.goto("/settings");
    await page.locator('button[data-value="workspace"]').click();

    // Scroll to notification preferences section
    await page
      .locator('text="Notification Preferences"')
      .scrollIntoViewIfNeeded();

    // ─── Toggle notification switches ───────────────────────────────────
    // Find all switches in the notifications section
    const notificationSwitches = page.locator('button[role="switch"]');

    // Toggle first notification switch
    const firstSwitch = notificationSwitches.first();
    await firstSwitch.click();

    // Verify save confirmation
    await expect(page.locator('text="saved"').first()).toBeVisible({
      timeout: 3000,
    });

    // Toggle it back
    await firstSwitch.click();
    await expect(page.locator('text="saved"').first()).toBeVisible({
      timeout: 3000,
    });

    // Cleanup
    await page.request.delete(
      `http://localhost:8889/api/workspaces/${workspace.id}`,
    );
  });

  test("global API keys can be entered", async ({ page }) => {
    // ─── Setup ──────────────────────────────────────────────────────────
    const user = await createTestUser(page, {
      email: `settings-keys-${Date.now()}@example.com`,
    });

    const workspace = await createTestWorkspace(page, {
      name: "Settings Keys Workspace",
      slug: `settings-keys-${Date.now()}`,
    });

    // ─── Navigate to global settings ────────────────────────────────────
    await page.goto("/settings");
    await page.locator('button[data-value="global"]').click();

    // ─── Enter Anthropic API key ────────────────────────────────────────
    const anthropicInput = page.locator('input[placeholder="sk-ant-..."]');
    await anthropicInput.fill("sk-ant-test-key-123");

    // ─── Enter OpenAI API key ───────────────────────────────────────────
    const openaiInput = page.locator('input[placeholder="sk-..."]');
    await openaiInput.fill("sk-test-key-456");

    // ─── Save keys ──────────────────────────────────────────────────────
    await page.locator('button:has-text("Save Keys")').click();
    await expect(page.locator('text="API keys saved"')).toBeVisible({
      timeout: 3000,
    });

    // ─── Verify keys are masked ─────────────────────────────────────────
    await expect(page.locator('text="Current: sk-a****-123"')).toBeVisible();
    await expect(page.locator('text="Current: sk-t****-456"')).toBeVisible();

    // Cleanup
    await page.request.delete(
      `http://localhost:8889/api/workspaces/${workspace.id}`,
    );
  });
});
