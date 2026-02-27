import { describe, it, expect, vi } from "vitest";
import { agentRoutes, type AgentManager } from "./agents.js";

const AGENT_1 = {
  sessionId: "a1",
  taskId: "t1",
  status: "running",
  startedAt: new Date().toISOString(),
};

function makeManager(overrides?: Partial<AgentManager>): AgentManager {
  return {
    listAgents: vi.fn().mockReturnValue([AGENT_1]),
    spawn: vi.fn().mockResolvedValue(AGENT_1),
    send: vi.fn().mockResolvedValue(undefined),
    kill: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe("agentRoutes", () => {
  describe("GET /api/agents", () => {
    it("returns agent list", async () => {
      const manager = makeManager();
      const app = agentRoutes(manager);
      const res = await app.request("/api/agents");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(1);
      expect(body[0].sessionId).toBe("a1");
    });

    it("returns empty array when no agents", async () => {
      const manager = makeManager({ listAgents: vi.fn().mockReturnValue([]) });
      const app = agentRoutes(manager);
      const res = await app.request("/api/agents");
      const body = await res.json();
      expect(body).toEqual([]);
    });
  });

  describe("POST /api/agents/spawn", () => {
    it("spawns agent and returns 201", async () => {
      const manager = makeManager();
      const app = agentRoutes(manager);
      const res = await app.request("/api/agents/spawn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId: "t1", workspacePath: "/tmp", context: "Fix the bug" }),
      });
      expect(res.status).toBe(201);
      expect(manager.spawn).toHaveBeenCalledWith({
        taskId: "t1",
        workspacePath: "/tmp",
        context: "Fix the bug",
      });
    });
  });

  describe("POST /api/agents/:id/send", () => {
    it("sends message to agent", async () => {
      const manager = makeManager();
      const app = agentRoutes(manager);
      const res = await app.request("/api/agents/a1/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "Continue working" }),
      });
      expect(res.status).toBe(200);
      expect(manager.send).toHaveBeenCalledWith("a1", "Continue working");
    });

    it("returns 404 when agent not found", async () => {
      const manager = makeManager({
        send: vi.fn().mockRejectedValue(new Error("Agent not found")),
      });
      const app = agentRoutes(manager);
      const res = await app.request("/api/agents/missing/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "hello" }),
      });
      expect(res.status).toBe(404);
    });
  });

  describe("DELETE /api/agents/:id", () => {
    it("kills agent", async () => {
      const manager = makeManager();
      const app = agentRoutes(manager);
      const res = await app.request("/api/agents/a1", { method: "DELETE" });
      expect(res.status).toBe(200);
      expect(manager.kill).toHaveBeenCalledWith("a1");
    });

    it("returns 404 when agent not found", async () => {
      const manager = makeManager({
        kill: vi.fn().mockRejectedValue(new Error("No such agent")),
      });
      const app = agentRoutes(manager);
      const res = await app.request("/api/agents/missing", { method: "DELETE" });
      expect(res.status).toBe(404);
    });
  });
});
