import { type Page, type BrowserContext } from "@playwright/test";

export interface TestUser {
  name: string;
  email: string;
  password: string;
  sessionToken?: string;
}

/**
 * Create a test user and sign them in
 */
export async function createTestUser(
  page: Page,
  user?: Partial<TestUser>,
): Promise<TestUser> {
  const testUser: TestUser = {
    name: user?.name ?? "Test User",
    email: user?.email ?? `test-${Date.now()}@example.com`,
    password: user?.password ?? "password123",
  };

  // Sign up via API
  const signupResponse = await page.request.post(
    "http://localhost:8889/api/auth/sign-up/email",
    {
      data: {
        name: testUser.name,
        email: testUser.email,
        password: testUser.password,
      },
    },
  );

  if (!signupResponse.ok()) {
    throw new Error(
      `Failed to sign up: ${signupResponse.status()} ${await signupResponse.text()}`,
    );
  }

  // Extract session token from cookies
  const cookies = await page.context().cookies();
  const sessionCookie = cookies.find((c) =>
    c.name.includes("better-auth.session_token"),
  );

  if (sessionCookie) {
    testUser.sessionToken = sessionCookie.value;
  }

  return testUser;
}

/**
 * Sign in an existing user
 */
export async function signIn(page: Page, user: TestUser): Promise<void> {
  const response = await page.request.post(
    "http://localhost:8889/api/auth/sign-in/email",
    {
      data: {
        email: user.email,
        password: user.password,
      },
    },
  );

  if (!response.ok()) {
    throw new Error(
      `Failed to sign in: ${response.status()} ${await response.text()}`,
    );
  }

  // Extract session token from cookies
  const cookies = await page.context().cookies();
  const sessionCookie = cookies.find((c) =>
    c.name.includes("better-auth.session_token"),
  );

  if (sessionCookie) {
    user.sessionToken = sessionCookie.value;
  }
}

/**
 * Sign in via UI (for testing the login flow)
 */
export async function signInViaUI(page: Page, user: TestUser): Promise<void> {
  await page.goto("/login");
  await page.locator('input[type="email"]').fill(user.email);
  await page.locator('input[type="password"]').fill(user.password);
  await page.locator('button[type="submit"]').click();

  // Wait for redirect to dashboard
  await page.waitForURL(/\/(workspaces|dashboard)/);
}

/**
 * Sign up via UI (for testing the signup flow)
 */
export async function signUpViaUI(page: Page, user: TestUser): Promise<void> {
  await page.goto("/signup");
  await page.locator('input[placeholder="Name"]').fill(user.name);
  await page.locator('input[type="email"]').fill(user.email);
  await page.locator('input[type="password"]').fill(user.password);
  await page.locator('button[type="submit"]').click();

  // Wait for redirect to dashboard or onboarding
  await page.waitForURL(/\/(workspaces|onboarding|dashboard)/);
}

/**
 * Create an authenticated browser context
 */
export async function createAuthenticatedContext(
  context: BrowserContext,
  user: TestUser,
): Promise<void> {
  if (!user.sessionToken) {
    throw new Error("User must have a session token");
  }

  // Set the session cookie
  await context.addCookies([
    {
      name: "better-auth.session_token",
      value: user.sessionToken,
      domain: "localhost",
      path: "/",
      httpOnly: true,
      secure: false,
      sameSite: "Lax",
    },
  ]);
}

/**
 * Sign out the current user
 */
export async function signOut(page: Page): Promise<void> {
  await page.request.post("http://localhost:8889/api/auth/sign-out");
  await page.context().clearCookies();
}
