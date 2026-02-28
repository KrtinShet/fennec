import { describe, it, expect, vi } from "vitest";
import { manageAgents } from "../tools/manage-agents.js";
import type { DaemonClient } from "../types.js";

function mockClient(overrides: Partial<DaemonClient> = {}): DaemonClient {
  return {
    get: vi.fn().mockResolvedValue({}),
    post: vi.fn().mockResolvedValue({}),
    patch: vi.fn().mockResolvedValue({}),
    delete: vi.fn().mockResolvedValue({}),
    ...overrides,
  };
}

describe("fennec_manage_agents", () => {
  it("has correct metadata", () => {
    expect(manageAgents.name).toBe("fennec_manage_agents");
    expect(manageAgents.description).toContain("Manage running agents");
    expect(manageAgents.inputSchema.action).toBeDefined();
  });

  describe("list action", () => {
    it("lists all agents", async () => {
      const agents = [{ sessionId: "s1" }, { sessionId: "s2" }];
      const client = mockClient({ get: vi.fn().mockResolvedValue(agents) });

      const result = await manageAgents.handler({ action: "list" }, client);

      expect(client.get).toHaveBeenCalledWith("/api/agents");
      const parsed = JSON.parse(result) as typeof agents;
      expect(parsed).toHaveLength(2);
    });
  });

  describe("get action", () => {
    it("returns specific agent", async () => {
      const agents = [
        { sessionId: "s1", status: "running" },
        { sessionId: "s2", status: "idle" },
      ];
      const client = mockClient({ get: vi.fn().mockResolvedValue(agents) });

      const result = await manageAgents.handler({ action: "get", sessionId: "s1" }, client);

      const parsed = JSON.parse(result) as { sessionId: string };
      expect(parsed.sessionId).toBe("s1");
    });

    it("returns error when sessionId missing", async () => {
      const client = mockClient();

      const result = await manageAgents.handler({ action: "get" }, client);

      const parsed = JSON.parse(result) as { error: string };
      expect(parsed.error).toContain("sessionId is required");
    });

    it("returns error when agent not found", async () => {
      const client = mockClient({ get: vi.fn().mockResolvedValue([]) });

      const result = await manageAgents.handler({ action: "get", sessionId: "bad" }, client);

      const parsed = JSON.parse(result) as { error: string };
      expect(parsed.error).toContain("not found");
    });
  });

  describe("send action", () => {
    it("sends message to agent", async () => {
      const client = mockClient({ post: vi.fn().mockResolvedValue({ ok: true }) });

      const result = await manageAgents.handler(
        { action: "send", sessionId: "s1", message: "hello" },
        client,
      );

      expect(client.post).toHaveBeenCalledWith("/api/agents/s1/send", { message: "hello" });
      const parsed = JSON.parse(result) as { ok: boolean };
      expect(parsed.ok).toBe(true);
    });

    it("returns error when sessionId missing", async () => {
      const client = mockClient();

      const result = await manageAgents.handler({ action: "send", message: "hello" }, client);

      const parsed = JSON.parse(result) as { error: string };
      expect(parsed.error).toContain("sessionId is required");
    });

    it("returns error when message missing", async () => {
      const client = mockClient();

      const result = await manageAgents.handler({ action: "send", sessionId: "s1" }, client);

      const parsed = JSON.parse(result) as { error: string };
      expect(parsed.error).toContain("message is required");
    });
  });

  describe("kill action", () => {
    it("kills agent", async () => {
      const client = mockClient({ delete: vi.fn().mockResolvedValue({ ok: true }) });

      const result = await manageAgents.handler({ action: "kill", sessionId: "s1" }, client);

      expect(client.delete).toHaveBeenCalledWith("/api/agents/s1");
      const parsed = JSON.parse(result) as { ok: boolean };
      expect(parsed.ok).toBe(true);
    });

    it("returns error when sessionId missing", async () => {
      const client = mockClient();

      const result = await manageAgents.handler({ action: "kill" }, client);

      const parsed = JSON.parse(result) as { error: string };
      expect(parsed.error).toContain("sessionId is required");
    });
  });
});
