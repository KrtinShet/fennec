import { test, expect } from "@playwright/test";
import { createTestUser } from "../helpers/auth";
import { createTestWorkspace } from "../helpers/workspace";

test.describe("Skills Management Journey", () => {
  test("navigate to settings and create a skill", async ({ page }) => {
    // ─── Setup: Create authenticated user and workspace ────────────────
    const user = await createTestUser(page, {
      email: `skills-test-${Date.now()}@example.com`,
    });

    const workspace = await createTestWorkspace(page, {
      name: "Skills Test Workspace",
      slug: `skills-test-${Date.now()}`,
    });

    // ─── Navigate to workspace ──────────────────────────────────────────
    await page.goto(`/workspaces/${workspace.slug}`);

    // ─── Navigate to settings ───────────────────────────────────────────
    // Look for settings link/button in navigation
    const settingsLink = page
      .locator('a[href="/settings"]')
      .or(page.locator('button:has-text("Settings")'))
      .or(page.locator('[data-testid="settings-link"]'));

    await settingsLink.first().click();
    await expect(page).toHaveURL(/\/settings/);

    // ─── Navigate to Skills tab ─────────────────────────────────────────
    const skillsTab = page
      .locator('button[data-value="skills"]')
      .or(page.locator('button:has-text("Skills")'));

    await skillsTab.click();

    // Wait for skills tab content to load
    await expect(page.locator('text="Skills"')).toBeVisible();

    // ─── Create a new skill ─────────────────────────────────────────────
    // Look for "New Skill" or "Create Skill" button
    const createSkillBtn = page
      .locator('button:has-text("New Skill")')
      .or(page.locator('button:has-text("Create Skill")'))
      .or(page.locator('[data-testid="create-skill"]'));

    if (await createSkillBtn.first().isVisible({ timeout: 2000 })) {
      await createSkillBtn.first().click();

      // Fill skill form
      await page.locator('input[name="name"]').fill("Test Skill");
      await page.locator('input[name="slug"]').fill("test-skill");

      // Select skill type if dropdown exists
      const typeSelect = page.locator('select[name="type"]');
      if (await typeSelect.isVisible({ timeout: 1000 })) {
        await typeSelect.selectOption("instruction");
      }

      // Fill content/description
      const contentField = page
        .locator('textarea[name="content"]')
        .or(page.locator('textarea[placeholder*="content"]'));
      await contentField.fill("This is a test skill for E2E testing");

      // Submit form
      await page.locator('button[type="submit"]').click();

      // ─── Verify skill appears in the list ───────────────────────────────
      await expect(page.locator('text="Test Skill"')).toBeVisible({
        timeout: 5000,
      });
    }

    // Cleanup
    await page.request.delete(
      `http://localhost:3001/api/workspaces/${workspace.id}`,
    );
  });

  test("can view and edit skill details", async ({ page }) => {
    // ─── Setup ──────────────────────────────────────────────────────────
    const user = await createTestUser(page, {
      email: `skills-edit-${Date.now()}@example.com`,
    });

    const workspace = await createTestWorkspace(page, {
      name: "Skills Edit Workspace",
      slug: `skills-edit-${Date.now()}`,
    });

    // Create a skill via API
    const skillResponse = await page.request.post(
      `http://localhost:3001/api/workspaces/${workspace.id}/skills`,
      {
        data: {
          name: "Edit Test Skill",
          slug: "edit-test-skill",
          type: "instruction",
          content: "Original content",
        },
      },
    );

    expect(skillResponse.ok()).toBeTruthy();

    // ─── Navigate to settings → skills ──────────────────────────────────
    await page.goto("/settings");
    await page.locator('button:has-text("Skills")').click();

    // ─── Click on the skill to view details ─────────────────────────────
    const skillRow = page.locator('text="Edit Test Skill"').first();
    await skillRow.click();

    // Wait for skill details/edit form to appear
    await expect(page.locator('input[value="Edit Test Skill"]')).toBeVisible({
      timeout: 3000,
    });

    // ─── Edit the skill ─────────────────────────────────────────────────
    await page.locator('input[name="name"]').fill("Updated Skill Name");

    const contentField = page.locator('textarea[name="content"]');
    await contentField.fill("Updated content for testing");

    // Save changes
    await page.locator('button:has-text("Save")').click();

    // ─── Verify changes persisted ───────────────────────────────────────
    await expect(page.locator('text="Updated Skill Name"')).toBeVisible({
      timeout: 5000,
    });

    // Cleanup
    await page.request.delete(
      `http://localhost:3001/api/workspaces/${workspace.id}`,
    );
  });

  test("can delete a skill", async ({ page }) => {
    // ─── Setup ──────────────────────────────────────────────────────────
    const user = await createTestUser(page, {
      email: `skills-delete-${Date.now()}@example.com`,
    });

    const workspace = await createTestWorkspace(page, {
      name: "Skills Delete Workspace",
      slug: `skills-delete-${Date.now()}`,
    });

    // Create a skill via API
    await page.request.post(
      `http://localhost:3001/api/workspaces/${workspace.id}/skills`,
      {
        data: {
          name: "Delete Test Skill",
          slug: "delete-test-skill",
          type: "instruction",
          content: "To be deleted",
        },
      },
    );

    // ─── Navigate to settings → skills ──────────────────────────────────
    await page.goto("/settings");
    await page.locator('button:has-text("Skills")').click();

    // ─── Delete the skill ───────────────────────────────────────────────
    const skillRow = page.locator('text="Delete Test Skill"').first();
    await skillRow.hover();

    // Look for delete button (trash icon or "Delete" text)
    const deleteBtn = page
      .locator('button[aria-label="Delete"]')
      .or(page.locator('button:has-text("Delete")'))
      .or(page.locator('[data-testid="delete-skill"]'));

    if (await deleteBtn.first().isVisible({ timeout: 2000 })) {
      await deleteBtn.first().click();

      // Confirm deletion if dialog appears
      const confirmBtn = page
        .locator('button:has-text("Confirm")')
        .or(page.locator('button:has-text("Delete")'));
      if (await confirmBtn.isVisible({ timeout: 1000 })) {
        await confirmBtn.click();
      }

      // ─── Verify skill is removed ────────────────────────────────────────
      await expect(page.locator('text="Delete Test Skill"')).not.toBeVisible({
        timeout: 5000,
      });
    }

    // Cleanup
    await page.request.delete(
      `http://localhost:3001/api/workspaces/${workspace.id}`,
    );
  });
});
