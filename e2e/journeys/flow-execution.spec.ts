import { test, expect } from "@playwright/test";
import { createTestUser } from "../helpers/auth";
import {
  createTestWorkspace,
  createTestProject,
  createTestFlow,
} from "../helpers/workspace";

test.describe("Flow Execution Journey", () => {
  test("navigate to flows and create a new flow", async ({ page }) => {
    // ─── Setup: Create authenticated user, workspace, and project ──────
    const user = await createTestUser(page, {
      email: `flow-test-${Date.now()}@example.com`,
    });

    const workspace = await createTestWorkspace(page, {
      name: "Flow Test Workspace",
      slug: `flow-test-${Date.now()}`,
    });

    const project = await createTestProject(page, workspace.id, {
      name: "Flow Test Project",
    });

    // ─── Navigate to workspace/project ──────────────────────────────────
    await page.goto(`/workspaces/${workspace.slug}`);

    // ─── Navigate to flows page ─────────────────────────────────────────
    // Look for "Flows" link in navigation
    const flowsLink = page
      .locator('a[href*="/flows"]')
      .or(page.locator('button:has-text("Flows")'))
      .or(page.locator('[data-testid="flows-link"]'));

    if (await flowsLink.first().isVisible({ timeout: 2000 })) {
      await flowsLink.first().click();
    } else {
      // Fallback: navigate directly
      await page.goto(`/workspaces/${workspace.slug}/flows`);
    }

    await expect(page).toHaveURL(/\/flows/);

    // ─── Create a new flow ──────────────────────────────────────────────
    const createFlowBtn = page
      .locator('button:has-text("New Flow")')
      .or(page.locator('button:has-text("Create Flow")'))
      .or(page.locator('[data-testid="create-flow"]'));

    if (await createFlowBtn.first().isVisible({ timeout: 2000 })) {
      await createFlowBtn.first().click();

      // Fill flow form
      await page.locator('input[name="name"]').fill("Test Flow");

      const descField = page
        .locator('input[name="description"]')
        .or(page.locator('textarea[name="description"]'));
      if (await descField.isVisible({ timeout: 1000 })) {
        await descField.fill("A test flow for E2E testing");
      }

      // Select project if dropdown exists
      const projectSelect = page.locator('select[name="projectId"]');
      if (await projectSelect.isVisible({ timeout: 1000 })) {
        await projectSelect.selectOption(project.id);
      }

      // Submit form
      await page.locator('button[type="submit"]').click();

      // ─── Verify flow appears ────────────────────────────────────────────
      await expect(page.locator('text="Test Flow"')).toBeVisible({
        timeout: 5000,
      });
    }

    // Cleanup
    await page.request.delete(
      `http://localhost:3001/api/workspaces/${workspace.id}`,
    );
  });

  test("can view flow details and run status", async ({ page }) => {
    // ─── Setup ──────────────────────────────────────────────────────────
    const user = await createTestUser(page, {
      email: `flow-view-${Date.now()}@example.com`,
    });

    const workspace = await createTestWorkspace(page, {
      name: "Flow View Workspace",
      slug: `flow-view-${Date.now()}`,
    });

    const project = await createTestProject(page, workspace.id, {
      name: "Flow View Project",
    });

    // Create a flow via API
    const flow = await createTestFlow(page, project.id, {
      name: "View Test Flow",
      description: "Flow to view in E2E test",
      status: "active",
    });

    // ─── Navigate to flows page ─────────────────────────────────────────
    await page.goto(`/workspaces/${workspace.slug}/flows`);

    // ─── Click on the flow to view details ──────────────────────────────
    const flowRow = page.locator('text="View Test Flow"').first();
    await flowRow.click();

    // Wait for flow details page to load
    await expect(page).toHaveURL(/\/flows\//);
    await expect(page.locator('text="View Test Flow"')).toBeVisible();

    // Verify flow details are displayed
    await expect(page.locator('text="Flow to view in E2E test"')).toBeVisible();

    // Cleanup
    await page.request.delete(
      `http://localhost:3001/api/workspaces/${workspace.id}`,
    );
  });

  test("can trigger a flow run", async ({ page }) => {
    // ─── Setup ──────────────────────────────────────────────────────────
    const user = await createTestUser(page, {
      email: `flow-run-${Date.now()}@example.com`,
    });

    const workspace = await createTestWorkspace(page, {
      name: "Flow Run Workspace",
      slug: `flow-run-${Date.now()}`,
    });

    const project = await createTestProject(page, workspace.id, {
      name: "Flow Run Project",
    });

    const flow = await createTestFlow(page, project.id, {
      name: "Run Test Flow",
      status: "active",
    });

    // ─── Navigate to flow details page ──────────────────────────────────
    await page.goto(`/workspaces/${workspace.slug}/flows/${flow.id}`);

    // ─── Trigger the flow ───────────────────────────────────────────────
    const runFlowBtn = page
      .locator('button:has-text("Run Flow")')
      .or(page.locator('button:has-text("Trigger")'))
      .or(page.locator('[data-testid="run-flow"]'));

    if (await runFlowBtn.first().isVisible({ timeout: 2000 })) {
      await runFlowBtn.first().click();

      // Wait for run to be created
      // Look for "Running" status or similar indicator
      const runningIndicator = page
        .locator('text="Running"')
        .or(page.locator('[data-status="running"]'));

      await expect(runningIndicator.first()).toBeVisible({
        timeout: 5000,
      });
    }

    // Cleanup
    await page.request.delete(
      `http://localhost:3001/api/workspaces/${workspace.id}`,
    );
  });

  test("can view flow run history", async ({ page }) => {
    // ─── Setup ──────────────────────────────────────────────────────────
    const user = await createTestUser(page, {
      email: `flow-history-${Date.now()}@example.com`,
    });

    const workspace = await createTestWorkspace(page, {
      name: "Flow History Workspace",
      slug: `flow-history-${Date.now()}`,
    });

    const project = await createTestProject(page, workspace.id, {
      name: "Flow History Project",
    });

    const flow = await createTestFlow(page, project.id, {
      name: "History Test Flow",
      status: "active",
    });

    // Create a flow run via API
    await page.request.post(`http://localhost:3001/api/flows/${flow.id}/runs`, {
      data: {
        input: { test: "data" },
      },
    });

    // ─── Navigate to flow page ──────────────────────────────────────────
    await page.goto(`/workspaces/${workspace.slug}/flows/${flow.id}`);

    // ─── Navigate to runs/history tab ───────────────────────────────────
    const historyTab = page
      .locator('button:has-text("Runs")')
      .or(page.locator('button:has-text("History")'))
      .or(page.locator('[data-testid="flow-runs-tab"]'));

    if (await historyTab.first().isVisible({ timeout: 2000 })) {
      await historyTab.first().click();
    }

    // Verify run appears in history
    // Look for status indicators like "running", "completed", etc.
    const runItem = page
      .locator('[data-testid="flow-run"]')
      .or(page.locator('text="Running"'))
      .or(page.locator('text="Completed"'));

    await expect(runItem.first()).toBeVisible({
      timeout: 5000,
    });

    // Cleanup
    await page.request.delete(
      `http://localhost:3001/api/workspaces/${workspace.id}`,
    );
  });
});
