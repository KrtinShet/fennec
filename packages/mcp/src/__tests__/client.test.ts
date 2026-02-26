import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createDaemonClient } from "../client.js";

describe("createDaemonClient", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    globalThis.fetch = vi.fn();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("GET sends correct request", async () => {
    vi.mocked(globalThis.fetch).mockResolvedValue(
      new Response(JSON.stringify({ status: "ok" }), { status: 200 }),
    );

    const client = createDaemonClient("http://localhost:4567");
    const result = await client.get("/api/health");

    expect(globalThis.fetch).toHaveBeenCalledWith(
      "http://localhost:4567/api/health",
      expect.objectContaining({ method: "GET" }),
    );
    expect(result).toEqual({ status: "ok" });
  });

  it("POST sends body", async () => {
    vi.mocked(globalThis.fetch).mockResolvedValue(
      new Response(JSON.stringify({ id: "1" }), { status: 201 }),
    );

    const client = createDaemonClient("http://localhost:4567");
    const result = await client.post("/api/projects", { name: "test" });

    expect(globalThis.fetch).toHaveBeenCalledWith(
      "http://localhost:4567/api/projects",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ name: "test" }),
      }),
    );
    expect(result).toEqual({ id: "1" });
  });

  it("throws on non-ok response", async () => {
    vi.mocked(globalThis.fetch).mockResolvedValue(
      new Response("Not Found", { status: 404 }),
    );

    const client = createDaemonClient("http://localhost:4567");
    await expect(client.get("/api/missing")).rejects.toThrow("failed (404)");
  });
});
