import { test, expect } from "@playwright/test";

// These tests hit the Hono API server directly (port 3001)
const API_BASE = "http://localhost:3001";

let token: string;

test.describe("API CRUD endpoints", () => {
  test.beforeAll(async ({ request }) => {
    // Sign up a test user via Better Auth
    const signUpRes = await request.post(`${API_BASE}/api/auth/sign-up/email`, {
      data: {
        name: "Test User",
        email: "test@fennec.dev",
        password: "testpassword123",
      },
    });
    const signUpData = await signUpRes.json();
    token = signUpData.token;

    // If sign-up fails (user exists), sign in instead
    if (!token) {
      const signInRes = await request.post(
        `${API_BASE}/api/auth/sign-in/email`,
        {
          data: {
            email: "test@fennec.dev",
            password: "testpassword123",
          },
        },
      );
      const signInData = await signInRes.json();
      token = signInData.token;
    }
  });

  test("GET /health returns ok", async ({ request }) => {
    const res = await request.get(`${API_BASE}/health`);
    expect(res.ok()).toBe(true);
    const body = await res.json();
    expect(body.status).toBe("ok");
  });

  test("Workspace CRUD routes respond", async ({ request }) => {
    // Create
    const createRes = await request.post(`${API_BASE}/api/workspaces`, {
      data: {
        name: "E2E Workspace",
        slug: "e2e-workspace",
        description: "test",
      },
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(createRes.status()).toBe(201);
    const created = await createRes.json();
    expect(created.data.name).toBe("E2E Workspace");

    const wsId = created.data.id;

    // List
    const listRes = await request.get(`${API_BASE}/api/workspaces`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(listRes.ok()).toBe(true);

    // Get
    const getRes = await request.get(`${API_BASE}/api/workspaces/${wsId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(getRes.ok()).toBe(true);

    // Update
    const updateRes = await request.put(`${API_BASE}/api/workspaces/${wsId}`, {
      data: { name: "Updated" },
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(updateRes.ok()).toBe(true);

    // Delete
    const deleteRes = await request.delete(
      `${API_BASE}/api/workspaces/${wsId}`,
      {
        headers: { Authorization: `Bearer ${token}` },
      },
    );
    expect(deleteRes.ok()).toBe(true);
  });

  test("Task CRUD routes respond", async ({ request }) => {
    const createRes = await request.post(
      `${API_BASE}/api/projects/proj_1/tasks`,
      {
        data: { title: "E2E Task", description: "test" },
        headers: { Authorization: `Bearer ${token}` },
      },
    );
    expect(createRes.status()).toBe(201);
    const created = await createRes.json();

    const taskId = created.data.id;

    const listRes = await request.get(`${API_BASE}/api/projects/proj_1/tasks`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(listRes.ok()).toBe(true);

    const getRes = await request.get(`${API_BASE}/api/tasks/${taskId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(getRes.ok()).toBe(true);

    const updateRes = await request.put(`${API_BASE}/api/tasks/${taskId}`, {
      data: { status: "running" },
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(updateRes.ok()).toBe(true);

    const deleteRes = await request.delete(`${API_BASE}/api/tasks/${taskId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(deleteRes.ok()).toBe(true);
  });
});
