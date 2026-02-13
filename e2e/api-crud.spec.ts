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

  test("Repository CRUD routes respond", async ({ request }) => {
    // First create a workspace + project to attach repos to
    const wsRes = await request.post(`${API_BASE}/api/workspaces`, {
      data: { name: "Repo E2E WS", slug: "repo-e2e", description: "test" },
      headers: { Authorization: `Bearer ${token}` },
    });
    const wsId = (await wsRes.json()).data.id;

    const projRes = await request.post(
      `${API_BASE}/api/workspaces/${wsId}/projects`,
      {
        data: { name: "Repo E2E Project" },
        headers: { Authorization: `Bearer ${token}` },
      },
    );
    expect(projRes.status()).toBe(201);
    const projId = (await projRes.json()).data.id;

    // Create repository
    const createRes = await request.post(
      `${API_BASE}/api/projects/${projId}/repositories`,
      {
        data: {
          url: "git@github.com:e2e/test-repo.git",
          name: "test-repo",
          defaultBranch: "main",
        },
        headers: { Authorization: `Bearer ${token}` },
      },
    );
    expect(createRes.status()).toBe(201);
    const created = await createRes.json();
    expect(created.data.name).toBe("test-repo");
    const repoId = created.data.id;

    // List by project
    const listByProjRes = await request.get(
      `${API_BASE}/api/projects/${projId}/repositories`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    expect(listByProjRes.ok()).toBe(true);
    const listByProj = await listByProjRes.json();
    expect(listByProj.data.length).toBeGreaterThanOrEqual(1);

    // List by workspace
    const listByWsRes = await request.get(
      `${API_BASE}/api/workspaces/${wsId}/repositories`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    expect(listByWsRes.ok()).toBe(true);

    // Get single
    const getRes = await request.get(`${API_BASE}/api/repositories/${repoId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(getRes.ok()).toBe(true);
    const got = await getRes.json();
    expect(got.data.name).toBe("test-repo");

    // Update
    const updateRes = await request.put(
      `${API_BASE}/api/repositories/${repoId}`,
      {
        data: { name: "updated-repo", defaultBranch: "develop" },
        headers: { Authorization: `Bearer ${token}` },
      },
    );
    expect(updateRes.ok()).toBe(true);
    const updated = await updateRes.json();
    expect(updated.data.name).toBe("updated-repo");

    // Delete
    const deleteRes = await request.delete(
      `${API_BASE}/api/repositories/${repoId}`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    expect(deleteRes.ok()).toBe(true);

    // Cleanup
    await request.delete(`${API_BASE}/api/workspaces/${wsId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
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
