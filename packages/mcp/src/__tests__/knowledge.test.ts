import { describe, it, expect, vi, beforeEach } from "vitest";
import type { DaemonClient } from "../types.js";
import { searchKnowledge, logDecision, getDecisions } from "../tools/knowledge.js";

function mockClient(): DaemonClient {
  return {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  };
}

describe("fennec_search_knowledge", () => {
  let client: DaemonClient;

  beforeEach(() => {
    client = mockClient();
  });

  it("calls /api/knowledge/search with query parameter", async () => {
    const results = [
      { id: "k1", projectId: "p1", type: "decision", content: "Use PostgreSQL", metadata: {}, createdAt: "2026-01-01T00:00:00.000Z" },
    ];
    vi.mocked(client.get).mockResolvedValue(results);

    const output = await searchKnowledge.handler({ query: "database" }, client);
    const parsed = JSON.parse(output);

    expect(client.get).toHaveBeenCalledWith("/api/knowledge/search?q=database");
    expect(parsed).toHaveLength(1);
    expect(parsed[0].content).toBe("Use PostgreSQL");
  });

  it("passes projectId and limit as query params", async () => {
    vi.mocked(client.get).mockResolvedValue([]);

    await searchKnowledge.handler({ query: "auth", projectId: "p1", limit: 5 }, client);

    expect(client.get).toHaveBeenCalledWith("/api/knowledge/search?q=auth&projectId=p1&limit=5");
  });

  it("works with only required query param", async () => {
    vi.mocked(client.get).mockResolvedValue([]);

    await searchKnowledge.handler({ query: "test" }, client);

    expect(client.get).toHaveBeenCalledWith("/api/knowledge/search?q=test");
  });
});

describe("fennec_log_decision", () => {
  let client: DaemonClient;

  beforeEach(() => {
    client = mockClient();
  });

  it("posts to /api/decisions with all fields", async () => {
    const created = {
      id: "d1",
      projectId: "p1",
      title: "Use ESM",
      rationale: "Better tree shaking",
      context: "Considered CJS but rejected",
      createdAt: "2026-01-01T00:00:00.000Z",
    };
    vi.mocked(client.post).mockResolvedValue(created);

    const output = await logDecision.handler(
      {
        projectId: "p1",
        title: "Use ESM",
        rationale: "Better tree shaking",
        context: "Considered CJS but rejected",
      },
      client,
    );
    const parsed = JSON.parse(output);

    expect(client.post).toHaveBeenCalledWith("/api/decisions", {
      projectId: "p1",
      title: "Use ESM",
      rationale: "Better tree shaking",
      context: "Considered CJS but rejected",
    });
    expect(parsed.id).toBe("d1");
    expect(parsed.title).toBe("Use ESM");
  });

  it("posts with only required fields", async () => {
    vi.mocked(client.post).mockResolvedValue({ id: "d2", projectId: "p1", title: "Use Hono" });

    await logDecision.handler({ projectId: "p1", title: "Use Hono" }, client);

    expect(client.post).toHaveBeenCalledWith("/api/decisions", {
      projectId: "p1",
      title: "Use Hono",
    });
  });
});

describe("fennec_get_decisions", () => {
  let client: DaemonClient;

  beforeEach(() => {
    client = mockClient();
  });

  it("fetches all decisions when no projectId", async () => {
    vi.mocked(client.get).mockResolvedValue([]);

    await getDecisions.handler({}, client);

    expect(client.get).toHaveBeenCalledWith("/api/decisions");
  });

  it("filters by projectId", async () => {
    const decisions = [
      { id: "d1", projectId: "p1", title: "Use ESM", createdAt: "2026-01-01T00:00:00.000Z" },
    ];
    vi.mocked(client.get).mockResolvedValue(decisions);

    const output = await getDecisions.handler({ projectId: "p1" }, client);
    const parsed = JSON.parse(output);

    expect(client.get).toHaveBeenCalledWith("/api/decisions?projectId=p1");
    expect(parsed).toHaveLength(1);
  });
});
