import { describe, it, expect, beforeEach } from "vitest";
import { createApp } from "../app";
import { resetProcessManager, getProcessManager } from "../lib/process-manager";

describe("GET /health", () => {
  beforeEach(() => {
    resetProcessManager();
  });

  it("returns health response with ok status when idle", async () => {
    const app = createApp();
    const res = await app.request("/health");

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("ok");
    expect(body.activeSessions).toBe(0);
    expect(body.maxSessions).toBeGreaterThan(0);
    expect(body.uptime).toBeGreaterThanOrEqual(0);
    expect(body.version).toBe("1");
  });

  it("returns degraded status when near capacity", async () => {
    const app = createApp();
    const pm = getProcessManager();
    const max = pm.getMaxSessions();

    // Fill to > 90% capacity
    const fillCount = Math.ceil(max * 0.91);
    for (let i = 0; i < fillCount; i++) {
      pm.registerSession({
        requestId: `fill-${i}`,
        threadId: `thread-${i}`,
        turnId: null,
        taskId: null,
        workspaceId: "ws-1",
        sandboxId: "sb-1",
        sessionId: null,
        model: "sonnet",
        systemPrompt: "",
        userMessage: "test",
        permissionMode: "allowAll",
        mcpConfig: null,
        envVars: {},
        resumeSession: false,
      });
    }

    const res = await app.request("/health");
    const body = await res.json();
    expect(body.status).toBe("degraded");
    expect(body.activeSessions).toBe(fillCount);
  });
});

describe("GET /ready", () => {
  it("returns ok when gateway is running", async () => {
    const app = createApp();
    const res = await app.request("/ready");

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("ok");
  });
});
