import { describe, it, expect, beforeEach, vi } from "vitest";
import { createApp } from "../app";
import { resetProcessManager, getProcessManager } from "../lib/process-manager";

// Mock GATEWAY_SECRET for auth
vi.stubEnv("GATEWAY_SECRET", "test-secret-token");

function makeValidRequest(overrides?: Partial<Record<string, unknown>>) {
  return {
    requestId: "req-001",
    threadId: "thread-001",
    turnId: "turn-001",
    taskId: null,
    workspaceId: "ws-001",
    sandboxId: "sandbox-001",
    sessionId: null,
    model: "sonnet",
    systemPrompt: "You are a helpful assistant.",
    userMessage: "Hello, world!",
    permissionMode: "allowAll",
    mcpConfig: null,
    envVars: {},
    resumeSession: false,
    ...overrides,
  };
}

describe("POST /execute", () => {
  beforeEach(() => {
    resetProcessManager();
  });

  it("rejects requests without gateway token", async () => {
    const app = createApp();
    const res = await app.request("/execute", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(makeValidRequest()),
    });

    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error).toBe("UNAUTHORIZED");
  });

  it("rejects requests with invalid gateway token", async () => {
    const app = createApp();
    const res = await app.request("/execute", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Gateway-Token": "wrong-token",
      },
      body: JSON.stringify(makeValidRequest()),
    });

    expect(res.status).toBe(401);
  });

  it("accepts valid execution request and returns immediately", async () => {
    const app = createApp();
    const res = await app.request("/execute", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Gateway-Token": "test-secret-token",
      },
      body: JSON.stringify(makeValidRequest()),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.requestId).toBe("req-001");
    expect(body.status).toBe("accepted");
  });

  it("validates request body fields", async () => {
    const app = createApp();
    const res = await app.request("/execute", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Gateway-Token": "test-secret-token",
      },
      body: JSON.stringify({ requestId: "" }), // Missing required fields
    });

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe("VALIDATION_ERROR");
  });

  it("validates model enum", async () => {
    const app = createApp();
    const res = await app.request("/execute", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Gateway-Token": "test-secret-token",
      },
      body: JSON.stringify(makeValidRequest({ model: "gpt-4" })),
    });

    expect(res.status).toBe(400);
  });

  it("returns CAPACITY_EXCEEDED when at max sessions", async () => {
    const app = createApp();
    const pm = getProcessManager();

    // Fill up all sessions
    const max = pm.getMaxSessions();
    for (let i = 0; i < max; i++) {
      pm.registerSession(makeValidRequest({ requestId: `fill-${i}` }) as any);
    }

    const res = await app.request("/execute", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Gateway-Token": "test-secret-token",
      },
      body: JSON.stringify(makeValidRequest({ requestId: "overflow" })),
    });

    expect(res.status).toBe(429);
    const body = await res.json();
    expect(body.error).toBe("CAPACITY_EXCEEDED");
    expect(body.retryAfterMs).toBe(5000);
  });

  it("deduplicates requests with the same requestId", async () => {
    const app = createApp();

    // First request
    await app.request("/execute", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Gateway-Token": "test-secret-token",
      },
      body: JSON.stringify(makeValidRequest()),
    });

    // Duplicate request
    const res = await app.request("/execute", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Gateway-Token": "test-secret-token",
      },
      body: JSON.stringify(makeValidRequest()),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.duplicate).toBe(true);
  });
});
