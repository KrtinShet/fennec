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

  // ── Tasks (new methods) ─────────────────────────────

  describe("tasks (execution & dependencies)", () => {
    it("execute calls POST /api/tasks/:id/execute", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.tasks.execute("t1");
      expect(client.post).toHaveBeenCalledWith("/api/tasks/t1/execute", undefined);
    });

    it("cancelExecution calls DELETE /api/tasks/:id/execute", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.tasks.cancelExecution("t1");
      expect(client.delete).toHaveBeenCalledWith("/api/tasks/t1/execute");
    });

    it("getExecutionStatus calls GET /api/tasks/:id/execute/status", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.tasks.getExecutionStatus("t1");
      expect(client.get).toHaveBeenCalledWith("/api/tasks/t1/execute/status");
    });

    it("createDependency calls POST /api/tasks/:id/dependencies", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.tasks.createDependency("t2", "t1");
      expect(client.post).toHaveBeenCalledWith("/api/tasks/t2/dependencies", { dependsOnTaskId: "t1" });
    });

    it("removeDependency calls DELETE /api/tasks/:taskId/dependencies/:depId", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.tasks.removeDependency("t1", 42);
      expect(client.delete).toHaveBeenCalledWith("/api/tasks/t1/dependencies/42");
    });
  });

  // ── Ideas (new methods) ─────────────────────────────

  describe("ideas (update, delete, AI)", () => {
    it("update calls PATCH /api/ideas/:id", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.ideas.update("i1", { title: "Updated", content: "New content" });
      expect(client.patch).toHaveBeenCalledWith("/api/ideas/i1", { title: "Updated", content: "New content" });
    });

    it("delete calls DELETE /api/ideas/:id", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.ideas.delete("i1");
      expect(client.delete).toHaveBeenCalledWith("/api/ideas/i1");
    });

    it("elaborateAI calls POST /api/ideas/:id/elaborate-ai", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.ideas.elaborateAI("i1");
      expect(client.post).toHaveBeenCalledWith("/api/ideas/i1/elaborate-ai", undefined);
    });

    it("synthesize calls POST /api/ideas/:id/synthesize", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.ideas.synthesize("i1");
      expect(client.post).toHaveBeenCalledWith("/api/ideas/i1/synthesize", undefined);
    });

    it("getElaboration calls GET /api/ideas/:id/elaboration", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.ideas.getElaboration("i1");
      expect(client.get).toHaveBeenCalledWith("/api/ideas/i1/elaboration");
    });
  });

  // ── TaskGroups (new methods) ────────────────────────

  describe("taskGroups (expanded)", () => {
    it("list with filter adds query params", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.taskGroups.list({ projectId: "p1", status: "open" });
      const url = client.get.mock.calls[0]![0] as string;
      expect(url).toContain("/api/task-groups?");
      expect(url).toContain("projectId=p1");
      expect(url).toContain("status=open");
    });

    it("get calls GET /api/task-groups/:id", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.taskGroups.get("g1");
      expect(client.get).toHaveBeenCalledWith("/api/task-groups/g1");
    });

    it("update calls PATCH /api/task-groups/:id", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.taskGroups.update("g1", { title: "Sprint 2", status: "completed" });
      expect(client.patch).toHaveBeenCalledWith("/api/task-groups/g1", { title: "Sprint 2", status: "completed" });
    });

    it("removeTask calls DELETE /api/task-groups/:groupId/tasks/:taskId", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.taskGroups.removeTask("g1", "t1");
      expect(client.delete).toHaveBeenCalledWith("/api/task-groups/g1/tasks/t1");
    });

    it("execute calls POST /api/task-groups/:id/execute", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.taskGroups.execute("g1");
      expect(client.post).toHaveBeenCalledWith("/api/task-groups/g1/execute", undefined);
    });

    it("delete calls DELETE /api/task-groups/:id", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.taskGroups.delete("g1");
      expect(client.delete).toHaveBeenCalledWith("/api/task-groups/g1");
    });
  });

  // ── Projects (decomposition) ───────────────────────

  describe("projects (decomposition)", () => {
    it("decompose calls POST /api/projects/:id/decompose", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.projects.decompose("p1", { intent: "Add auth", strategy: "parallel" });
      expect(client.post).toHaveBeenCalledWith("/api/projects/p1/decompose", { intent: "Add auth", strategy: "parallel" });
    });

    it("getDecomposition calls GET /api/projects/:id/decompose/:planId", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.projects.getDecomposition("p1", "plan-1");
      expect(client.get).toHaveBeenCalledWith("/api/projects/p1/decompose/plan-1");
    });

    it("approveDecomposition calls POST /api/projects/:id/decompose/:planId/approve", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.projects.approveDecomposition("p1", "plan-1");
      expect(client.post).toHaveBeenCalledWith("/api/projects/p1/decompose/plan-1/approve");
    });
  });

  // ── Missions ───────────────────────────────────────

  describe("missions", () => {
    it("list with filter adds query params", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.missions.list({ projectId: "p1", status: "executing" });
      const url = client.get.mock.calls[0]![0] as string;
      expect(url).toContain("/api/missions?");
      expect(url).toContain("projectId=p1");
      expect(url).toContain("status=executing");
    });

    it("list with no filter calls GET /api/missions", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.missions.list();
      expect(client.get).toHaveBeenCalledWith("/api/missions");
    });

    it("get calls GET /api/missions/:id", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.missions.get("m1");
      expect(client.get).toHaveBeenCalledWith("/api/missions/m1");
    });

    it("start calls POST /api/missions/:id/start", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.missions.start("m1");
      expect(client.post).toHaveBeenCalledWith("/api/missions/m1/start", undefined);
    });

    it("pause calls POST /api/missions/:id/pause", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.missions.pause("m1");
      expect(client.post).toHaveBeenCalledWith("/api/missions/m1/pause", undefined);
    });

    it("resume calls POST /api/missions/:id/resume", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.missions.resume("m1");
      expect(client.post).toHaveBeenCalledWith("/api/missions/m1/resume", undefined);
    });

    it("cancel calls DELETE /api/missions/:id", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.missions.cancel("m1");
      expect(client.delete).toHaveBeenCalledWith("/api/missions/m1");
    });

    it("listMilestones calls GET /api/missions/:id/milestones", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.missions.listMilestones("m1");
      expect(client.get).toHaveBeenCalledWith("/api/missions/m1/milestones");
    });

    it("listEvents calls GET /api/missions/:id/events with limit", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.missions.listEvents("m1", 20);
      const url = client.get.mock.calls[0]![0] as string;
      expect(url).toContain("/api/missions/m1/events?");
      expect(url).toContain("limit=20");
    });

    it("listEvents without limit calls GET /api/missions/:id/events", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.missions.listEvents("m1");
      expect(client.get).toHaveBeenCalledWith("/api/missions/m1/events");
    });
  });

  // ── Skills ─────────────────────────────────────────

  describe("skills", () => {
    it("list with filter adds query params", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.skills.list({ projectId: "p1", tags: "auth", scope: "workflow" });
      const url = client.get.mock.calls[0]![0] as string;
      expect(url).toContain("/api/skills?");
      expect(url).toContain("projectId=p1");
      expect(url).toContain("tags=auth");
      expect(url).toContain("scope=workflow");
    });

    it("list with no filter calls GET /api/skills", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.skills.list();
      expect(client.get).toHaveBeenCalledWith("/api/skills");
    });

    it("get calls GET /api/skills/:id", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.skills.get("s1");
      expect(client.get).toHaveBeenCalledWith("/api/skills/s1");
    });

    it("create calls POST /api/skills", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      const data = { name: "auth-skill", content: "# Auth", tags: ["auth"], scope: "workflow" };
      await proxy.skills.create(data);
      expect(client.post).toHaveBeenCalledWith("/api/skills", data);
    });

    it("update calls PATCH /api/skills/:id", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.skills.update("s1", { name: "updated-skill", content: "# Updated" });
      expect(client.patch).toHaveBeenCalledWith("/api/skills/s1", { name: "updated-skill", content: "# Updated" });
    });

    it("delete calls DELETE /api/skills/:id", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.skills.delete("s1");
      expect(client.delete).toHaveBeenCalledWith("/api/skills/s1");
    });

    it("match calls POST /api/skills/match with description", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.skills.match("implement user authentication");
      expect(client.post).toHaveBeenCalledWith("/api/skills/match", { description: "implement user authentication" });
    });

    it("sync calls POST /api/skills/sync with projectId and path", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.skills.sync("p1", "/home/user/project");
      expect(client.post).toHaveBeenCalledWith("/api/skills/sync", { projectId: "p1", projectPath: "/home/user/project" });
    });
  });

  // ── Roles ─────────────────────────────────────────────

  describe("roles", () => {
    it("list calls GET /api/roles", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.roles.list();
      expect(client.get).toHaveBeenCalledWith("/api/roles");
    });

    it("get calls GET /api/roles/:name", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.roles.get("worker");
      expect(client.get).toHaveBeenCalledWith("/api/roles/worker");
    });

    it("classify calls POST /api/roles/classify", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      const input = { title: "Fix bug", description: "Auth is broken", tags: ["fix"] };
      await proxy.roles.classify(input);
      expect(client.post).toHaveBeenCalledWith("/api/roles/classify", input);
    });

    it("route calls POST /api/roles/route", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      const input = { title: "Refactor DB", description: "Move to Drizzle", fileScope: ["packages/db"] };
      await proxy.roles.route(input);
      expect(client.post).toHaveBeenCalledWith("/api/roles/route", input);
    });
  });

  // ── Budgets ──────────────────────────────────────────

  describe("budgets", () => {
    it("status calls GET /api/budgets/:projectId", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.budgets.status("p1");
      expect(client.get).toHaveBeenCalledWith("/api/budgets/p1");
    });

    it("set calls POST /api/budgets/:projectId", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      const config = { ceilingDollars: 50, enforcement: "warn", alertThresholds: [0.5, 0.8] };
      await proxy.budgets.set("p1", config);
      expect(client.post).toHaveBeenCalledWith("/api/budgets/p1", config);
    });

    it("entries calls GET /api/budgets/:projectId/entries", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.budgets.entries("p1");
      expect(client.get).toHaveBeenCalledWith("/api/budgets/p1/entries");
    });

    it("remove calls DELETE /api/budgets/:projectId", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.budgets.remove("p1");
      expect(client.delete).toHaveBeenCalledWith("/api/budgets/p1");
    });
  });

  // ── Sessions ─────────────────────────────────────────

  describe("sessions", () => {
    it("list with no filters calls GET /api/sessions", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.sessions.list();
      expect(client.get).toHaveBeenCalledWith("/api/sessions");
    });

    it("list with filters adds query params", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.sessions.list({ status: "running", role: "worker" });
      const url = client.get.mock.calls[0]![0] as string;
      expect(url).toContain("/api/sessions?");
      expect(url).toContain("status=running");
      expect(url).toContain("role=worker");
    });

    it("get calls GET /api/sessions/:sessionId", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.sessions.get("s1");
      expect(client.get).toHaveBeenCalledWith("/api/sessions/s1");
    });

    it("active calls GET /api/sessions/active", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.sessions.active();
      expect(client.get).toHaveBeenCalledWith("/api/sessions/active");
    });

    it("byTask calls GET /api/sessions/task/:taskId", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.sessions.byTask("t1");
      expect(client.get).toHaveBeenCalledWith("/api/sessions/task/t1");
    });
  });

  // ── Attention ────────────────────────────────────────

  describe("attention", () => {
    it("list calls GET /api/attention", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.attention.list();
      expect(client.get).toHaveBeenCalledWith("/api/attention");
    });

    it("needsInput calls GET /api/attention/needs-input", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.attention.needsInput();
      expect(client.get).toHaveBeenCalledWith("/api/attention/needs-input");
    });

    it("update calls PATCH /api/attention/:sessionId", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.attention.update("s1", { state: "needs_input", reason: "Waiting for approval" });
      expect(client.patch).toHaveBeenCalledWith("/api/attention/s1", { state: "needs_input", reason: "Waiting for approval" });
    });

    it("dismiss calls DELETE /api/attention/:sessionId", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.attention.dismiss("s1");
      expect(client.delete).toHaveBeenCalledWith("/api/attention/s1");
    });
  });

  // ── Timeline ─────────────────────────────────────────

  describe("timeline", () => {
    it("get calls GET /api/timeline/:sessionId", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.timeline.get("s1");
      expect(client.get).toHaveBeenCalledWith("/api/timeline/s1");
    });

    it("get with options adds query params", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.timeline.get("s1", { limit: 20, offset: 10 });
      const url = client.get.mock.calls[0]![0] as string;
      expect(url).toContain("/api/timeline/s1?");
      expect(url).toContain("limit=20");
      expect(url).toContain("offset=10");
    });

    it("project calls GET /api/timeline/project/:projectId", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.timeline.project("p1");
      expect(client.get).toHaveBeenCalledWith("/api/timeline/project/p1");
    });

    it("project with options adds query params", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.timeline.project("p1", { limit: 50, since: "2026-01-01T00:00:00Z" });
      const url = client.get.mock.calls[0]![0] as string;
      expect(url).toContain("/api/timeline/project/p1?");
      expect(url).toContain("limit=50");
      expect(url).toContain("since=2026-01-01T00%3A00%3A00Z");
    });

    it("stats calls GET /api/timeline/:sessionId/stats", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.timeline.stats("s1");
      expect(client.get).toHaveBeenCalledWith("/api/timeline/s1/stats");
    });
  });

  // ── Context ──────────────────────────────────────────

  describe("context", () => {
    it("compile calls POST /api/context/compile", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      const input = { taskId: "t1", projectId: "p1", projectPath: "/path", title: "Fix bug", description: "Auth broken" };
      await proxy.context.compile(input);
      expect(client.post).toHaveBeenCalledWith("/api/context/compile", input);
    });

    it("compile with fileScope passes it through", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      const input = { taskId: "t1", projectId: "p1", projectPath: "/path", title: "Fix", description: "D", fileScope: ["src/auth.ts"] };
      await proxy.context.compile(input);
      expect(client.post).toHaveBeenCalledWith("/api/context/compile", input);
    });

    it("memories calls GET /api/context/memories/:projectId", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.context.memories("p1");
      expect(client.get).toHaveBeenCalledWith("/api/context/memories/p1");
    });
  });

  // ── Orchestrate ──────────────────────────────────────

  describe("orchestrate", () => {
    it("start calls POST /api/orchestrate/:taskId", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.orchestrate.start("t1");
      expect(client.post).toHaveBeenCalledWith("/api/orchestrate/t1", undefined);
    });

    it("status calls GET /api/orchestrate/:taskId", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.orchestrate.status("t1");
      expect(client.get).toHaveBeenCalledWith("/api/orchestrate/t1");
    });

    it("cancel calls DELETE /api/orchestrate/:taskId", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.orchestrate.cancel("t1");
      expect(client.delete).toHaveBeenCalledWith("/api/orchestrate/t1");
    });

    it("active calls GET /api/orchestrate/active", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      await proxy.orchestrate.active();
      expect(client.get).toHaveBeenCalledWith("/api/orchestrate/active");
    });
  });

  // ── Hooks ────────────────────────────────────────────

  describe("hooks", () => {
    it("preTool calls POST /api/hooks/pre-tool", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      const event = { sessionId: "s1", toolName: "Edit", toolInput: "file.ts" };
      await proxy.hooks.preTool(event);
      expect(client.post).toHaveBeenCalledWith("/api/hooks/pre-tool", event);
    });

    it("postTool calls POST /api/hooks/post-tool", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      const event = { sessionId: "s1", toolUseId: "tu-1", status: "success", durationMs: 150 };
      await proxy.hooks.postTool(event);
      expect(client.post).toHaveBeenCalledWith("/api/hooks/post-tool", event);
    });

    it("attention calls POST /api/hooks/attention", async () => {
      const client = mockClient();
      const proxy = createFennecProxy(client);
      const event = { sessionId: "s1", reason: "Agent is stuck on permission error" };
      await proxy.hooks.attention(event);
      expect(client.post).toHaveBeenCalledWith("/api/hooks/attention", event);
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
