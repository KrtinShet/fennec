import { describe, it, expect, vi } from "vitest";
import { healthRoutes, type HealthDeps } from "./health.js";

function makeDeps(overrides?: Partial<HealthDeps>): HealthDeps {
  return {
    lifecycle: { status: () => ({ running: true, pid: 123, uptime: 60 }) } as HealthDeps["lifecycle"],
    activeAgentCount: () => 2,
    wsClientCount: () => 5,
    authEnabled: false,
    ...overrides,
  };
}

describe("GET /api/health", () => {
  it("returns status ok with metrics", async () => {
    const app = healthRoutes(makeDeps());
    const res = await app.request("/api/health");
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("ok");
    expect(body.uptime).toBe(60);
    expect(body.activeAgents).toBe(2);
    expect(body.wsClients).toBe(5);
    expect(typeof body.pid).toBe("number");
  });

  it("reflects zero agents and clients", async () => {
    const app = healthRoutes(makeDeps({ activeAgentCount: () => 0, wsClientCount: () => 0 }));
    const res = await app.request("/api/health");
    const body = await res.json();
    expect(body.activeAgents).toBe(0);
    expect(body.wsClients).toBe(0);
  });

  it("returns authEnabled false when auth is disabled", async () => {
    const app = healthRoutes(makeDeps({ authEnabled: false }));
    const res = await app.request("/api/health");
    const body = await res.json();
    expect(body.authEnabled).toBe(false);
  });

  it("returns authEnabled true when auth is enabled", async () => {
    const app = healthRoutes(makeDeps({ authEnabled: true }));
    const res = await app.request("/api/health");
    const body = await res.json();
    expect(body.authEnabled).toBe(true);
  });
});
