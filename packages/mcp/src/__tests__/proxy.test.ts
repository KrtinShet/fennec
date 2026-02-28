import { describe, it, expect, vi } from "vitest";
import { createFennecProxy } from "../proxy.js";
import type { DaemonClient } from "../types.js";

function mockClient(): DaemonClient & {
  get: ReturnType<typeof vi.fn>;
  post: ReturnType<typeof vi.fn>;
  patch: ReturnType<typeof vi.fn>;
  delete: ReturnType<typeof vi.fn>;
} {
  return {
    get: vi.fn().mockResolvedValue({}),
    post: vi.fn().mockResolvedValue({}),
    patch: vi.fn().mockResolvedValue({}),
    delete: vi.fn().mockResolvedValue({}),
  };
}

describe("createFennecProxy", () => {
  // ── Projects ──────────────────────────────────────────

  describe("projects", () => {
    it("list calls GET /api/projects", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.projects.list();
      expect(client.get).toHaveBeenCalledWith("/api/projects");
    });

    it("get calls GET /api/projects/:id", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.projects.get("p1");
      expect(client.get).toHaveBeenCalledWith("/api/projects/p1");
    });

    it("create calls POST /api/projects", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.projects.create({ name: "test", path: "/tmp" });
      expect(client.post).toHaveBeenCalledWith("/api/projects", { name: "test", path: "/tmp" });
    });

    it("scan calls POST /api/projects/:id/scan", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.projects.scan("p1");
      expect(client.post).toHaveBeenCalledWith("/api/projects/p1/scan", undefined);
    });

    it("onboard creates project then scans", async () => {
      const client = mockClient();
      client.post.mockResolvedValueOnce({ id: "p1" }).mockResolvedValueOnce({ tech: ["ts"] });
      const proxy = createFennecProxy(client);
      const result = await proxy.projects.onboard({ name: "test", path: "/tmp" });
      expect(client.post).toHaveBeenCalledTimes(2);
      expect(client.post).toHaveBeenNthCalledWith(1, "/api/projects", { name: "test", path: "/tmp" });
      expect(client.post).toHaveBeenNthCalledWith(2, "/api/projects/p1/scan");
      expect(result).toEqual({ project: { id: "p1" }, scanResult: { tech: ["ts"] } });
    });
  });

  // ── Tasks ─────────────────────────────────────────────

  describe("tasks", () => {
    it("list with no filter calls GET /api/tasks", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.tasks.list();
      expect(client.get).toHaveBeenCalledWith("/api/tasks");
    });

    it("list with filter adds query params", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.tasks.list({ projectId: "p1", status: "open" });
      const url = client.get.mock.calls[0]![0] as string;
      expect(url).toContain("/api/tasks?");
      expect(url).toContain("projectId=p1");
      expect(url).toContain("status=open");
    });

    it("get calls GET /api/tasks/:id", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.tasks.get("t1");
      expect(client.get).toHaveBeenCalledWith("/api/tasks/t1");
    });

    it("create calls POST /api/tasks", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      const data = { projectId: "p1", title: "Fix bug", priority: "high" as const };
      await proxy.tasks.create(data);
      expect(client.post).toHaveBeenCalledWith("/api/tasks", data);
    });

    it("update calls PATCH /api/tasks/:id", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.tasks.update("t1", { status: "done" });
      expect(client.patch).toHaveBeenCalledWith("/api/tasks/t1", { status: "done" });
    });

    it("getDependencies calls GET /api/tasks/:id/dependencies", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.tasks.getDependencies("t1");
      expect(client.get).toHaveBeenCalledWith("/api/tasks/t1/dependencies");
    });
  });

  // ── Ideas ─────────────────────────────────────────────

  describe("ideas", () => {
    it("list with filter adds query params", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.ideas.list({ projectId: "p1", status: "open" });
      const url = client.get.mock.calls[0]![0] as string;
      expect(url).toContain("projectId=p1");
      expect(url).toContain("status=open");
    });

    it("create calls POST /api/ideas", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.ideas.create({ projectId: "p1", title: "New feature" });
      expect(client.post).toHaveBeenCalledWith("/api/ideas", { projectId: "p1", title: "New feature" });
    });

    it("startElaboration calls POST /api/ideas/:id/elaborate", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      const data = { depth: "standard" as const, questions: [{ text: "q?", category: "functional", options: [{ id: "a", label: "A" }] }] };
      await proxy.ideas.startElaboration("i1", data);
      expect(client.post).toHaveBeenCalledWith("/api/ideas/i1/elaborate", data);
    });

    it("answerElaboration calls POST with answers wrapped", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      const answers = [{ questionId: "q1", selectedOption: "a" }];
      await proxy.ideas.answerElaboration("i1", "r1", answers);
      expect(client.post).toHaveBeenCalledWith("/api/ideas/i1/elaboration/r1/answer", { answers });
    });
  });

  // ── Proposals ─────────────────────────────────────────

  describe("proposals", () => {
    it("create calls POST /api/proposals", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.proposals.create({ projectId: "p1", title: "Proposal" });
      expect(client.post).toHaveBeenCalledWith("/api/proposals", { projectId: "p1", title: "Proposal" });
    });

    it("submit calls POST /api/proposals/:id/submit", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.proposals.submit("pr1");
      expect(client.post).toHaveBeenCalledWith("/api/proposals/pr1/submit", undefined);
    });

    it("approve calls POST /api/proposals/:id/approve", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.proposals.approve("pr1", "LGTM");
      expect(client.post).toHaveBeenCalledWith("/api/proposals/pr1/approve", { reviewNote: "LGTM" });
    });

    it("reject calls POST /api/proposals/:id/reject", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.proposals.reject("pr1", "Needs work");
      expect(client.post).toHaveBeenCalledWith("/api/proposals/pr1/reject", { reviewNote: "Needs work" });
    });
  });

  // ── Knowledge ─────────────────────────────────────────

  describe("knowledge", () => {
    it("search calls GET /api/knowledge/search with query params", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.knowledge.search("auth patterns", { projectId: "p1", limit: 5 });
      const url = client.get.mock.calls[0]![0] as string;
      expect(url).toContain("/api/knowledge/search?");
      expect(url).toContain("q=auth%20patterns");
      expect(url).toContain("projectId=p1");
      expect(url).toContain("limit=5");
    });
  });

  // ── Decisions ─────────────────────────────────────────

  describe("decisions", () => {
    it("list calls GET /api/decisions", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.decisions.list({ projectId: "p1" });
      const url = client.get.mock.calls[0]![0] as string;
      expect(url).toContain("projectId=p1");
    });

    it("log calls POST /api/decisions", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.decisions.log({ projectId: "p1", title: "Use Redis", rationale: "Performance" });
      expect(client.post).toHaveBeenCalledWith("/api/decisions", {
        projectId: "p1",
        title: "Use Redis",
        rationale: "Performance",
      });
    });
  });

  // ── Status ────────────────────────────────────────────

  describe("status", () => {
    it("report wraps payload in event format", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      const data = { taskId: "t1", status: "implementing", percentage: 50 };
      await proxy.status.report(data);
      expect(client.post).toHaveBeenCalledWith("/api/events", {
        type: "task.status_report",
        payload: data,
      });
    });
  });

  // ── Activity ──────────────────────────────────────────

  describe("activity", () => {
    it("list calls GET /api/events with filters", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.activity.list({ projectId: "p1", limit: 10 });
      const url = client.get.mock.calls[0]![0] as string;
      expect(url).toContain("/api/events?");
      expect(url).toContain("projectId=p1");
      expect(url).toContain("limit=10");
    });
  });

  // ── TaskGroups ────────────────────────────────────────

  describe("taskGroups", () => {
    it("create calls POST /api/task-groups", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.taskGroups.create({ projectId: "p1", title: "Sprint 1" });
      expect(client.post).toHaveBeenCalledWith("/api/task-groups", { projectId: "p1", title: "Sprint 1" });
    });

    it("addTask calls POST /api/task-groups/:id/tasks", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.taskGroups.addTask("g1", "t1");
      expect(client.post).toHaveBeenCalledWith("/api/task-groups/g1/tasks", { taskId: "t1" });
    });
  });

  // ── Diagrams ──────────────────────────────────────────

  describe("diagrams", () => {
    it("create calls POST /api/diagrams", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.diagrams.create({ projectId: "p1", title: "Arch", type: "mermaid", content: "graph LR" });
      expect(client.post).toHaveBeenCalledWith("/api/diagrams", {
        projectId: "p1",
        title: "Arch",
        type: "mermaid",
        content: "graph LR",
      });
    });

    it("update calls PATCH /api/diagrams/:id", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.diagrams.update("d1", { content: "updated" });
      expect(client.patch).toHaveBeenCalledWith("/api/diagrams/d1", { content: "updated" });
    });

    it("delete calls DELETE /api/diagrams/:id", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.diagrams.delete("d1");
      expect(client.delete).toHaveBeenCalledWith("/api/diagrams/d1");
    });
  });

  // ── Costs ─────────────────────────────────────────────

  describe("costs", () => {
    it("summary calls GET /api/costs/summary", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.costs.summary({ projectId: "p1" });
      const url = client.get.mock.calls[0]![0] as string;
      expect(url).toContain("/api/costs/summary?");
      expect(url).toContain("projectId=p1");
    });
  });

  // ── Errors ────────────────────────────────────────────

  describe("error handling", () => {
    it("throws on unknown domain", () => {
      const client = mockClient();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const proxy = createFennecProxy(client) as any;
      expect(() => proxy.unknown.method()).toThrow("Unknown domain");
    });

    it("throws on unknown method", () => {
      const client = mockClient();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const proxy = createFennecProxy(client) as any;
      expect(() => proxy.projects.nonexistent()).toThrow("Unknown method");
    });
  });
});
