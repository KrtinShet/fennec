import { test, expect } from "@playwright/test";

test("login page has link to signup", async ({ page }) => {
  await page.goto("/login");
  const signupLink = page.locator('a[href="/signup"]');
  await expect(signupLink).toBeVisible();
});

test("signup page has link to login", async ({ page }) => {
  await page.goto("/signup");
  const loginLink = page.locator('a[href="/login"]');
  await expect(loginLink).toBeVisible();
});
