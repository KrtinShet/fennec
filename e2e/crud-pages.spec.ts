import { test, expect } from "@playwright/test";

// All dashboard routes redirect unauthenticated users to /login.
// These tests verify pages load and auth redirect works correctly.

test.describe("Page navigation & auth redirects", () => {
  test("dashboard redirects to login", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login/);
  });

  test("chat page redirects to login", async ({ page }) => {
    await page.goto("/chat");
    await expect(page).toHaveURL(/\/login/);
  });

  test("tasks-related routes redirect to login", async ({ page }) => {
    await page.goto("/tasks");
    await expect(page).toHaveURL(/\/login/);
  });

  test("sprints page redirects to login", async ({ page }) => {
    await page.goto("/sprints");
    await expect(page).toHaveURL(/\/login/);
  });

  test("flows page redirects to login", async ({ page }) => {
    await page.goto("/flows");
    await expect(page).toHaveURL(/\/login/);
  });

  test("login page renders without redirect", async ({ page }) => {
    await page.goto("/login");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.locator('input[type="email"]')).toBeVisible();
  });

  test("signup page renders without redirect", async ({ page }) => {
    await page.goto("/signup");
    await expect(page).toHaveURL(/\/signup/);
    await expect(page.locator('input[type="email"]')).toBeVisible();
  });
});
