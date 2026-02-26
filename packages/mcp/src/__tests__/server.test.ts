import { describe, it, expect, vi } from "vitest";
import { createFennecMCPServer } from "../server.js";
import { ping } from "../tools/ping.js";

describe("createFennecMCPServer", () => {
  it("creates a server and client", () => {
    const { server, client } = createFennecMCPServer({
      daemonUrl: "http://localhost:4567",
    });

    expect(server).toBeDefined();
    expect(client).toBeDefined();
    expect(client.get).toBeTypeOf("function");
    expect(client.post).toBeTypeOf("function");
    expect(client.patch).toBeTypeOf("function");
    expect(client.delete).toBeTypeOf("function");
  });
});

describe("ping tool", () => {
  it("calls /api/health and returns JSON", async () => {
    const mockClient = {
      get: vi.fn().mockResolvedValue({ status: "ok", pid: 123, uptime: 10 }),
      post: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
    };

    const result = await ping.handler({}, mockClient);
    expect(mockClient.get).toHaveBeenCalledWith("/api/health");

    const parsed = JSON.parse(result) as { status: string; pid: number };
    expect(parsed.status).toBe("ok");
    expect(parsed.pid).toBe(123);
  });

  it("has correct metadata", () => {
    expect(ping.name).toBe("fennec_ping");
    expect(ping.description).toContain("Fennec daemon");
  });
});
