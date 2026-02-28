import { describe, it, expect, vi } from "vitest";
import { prRoutes, type PRStoreRoutes, type PRListItem, type PRDetail, type ShellExecutor } from "./prs.js";

const PR_LIST: PRListItem[] = [
  {
    groupId: "g1",
    groupTitle: "Add auth module",
    projectId: "p1",
    prUrl: "https://github.com/acme/app/pull/42",
    taskCount: 3,
    completedTasks: 2,
    failedTasks: 0,
    totalCost: "1.250000",
    createdAt: "2025-01-01T00:00:00Z",
  },
  {
    groupId: "g2",
    groupTitle: "Fix CI pipeline",
    projectId: "p1",
    prUrl: "https://github.com/acme/app/pull/43",
    taskCount: 1,
    completedTasks: 1,
    failedTasks: 0,
    totalCost: "0.500000",
    createdAt: "2025-01-02T00:00:00Z",
  },
];

const PR_DETAIL: PRDetail = {
  ...PR_LIST[0]!,
  tasks: [
    { id: "t1", title: "Create user model", status: "done", priority: "high" },
    { id: "t2", title: "Add login endpoint", status: "done", priority: "high" },
    { id: "t3", title: "Add tests", status: "open", priority: "medium" },
  ],
};

const DIFF_OUTPUT = `diff --git a/src/auth.ts b/src/auth.ts
new file mode 100644
--- /dev/null
+++ b/src/auth.ts
@@ -0,0 +1,5 @@
+export function authenticate() {
+  return true;
+}`;

const CHECKS_OUTPUT = `build\tpass\t2m30s\thttps://github.com/acme/app/actions/runs/1
lint\tpass\t1m10s\thttps://github.com/acme/app/actions/runs/2
test\tfail\t5m00s\thttps://github.com/acme/app/actions/runs/3`;

function makeStore(overrides?: Partial<PRStoreRoutes>): PRStoreRoutes {
  return {
    listPRs: vi.fn().mockResolvedValue(PR_LIST),
    getPRDetail: vi.fn().mockResolvedValue(PR_DETAIL),
    ...overrides,
  };
}

function makeExec(overrides?: Partial<Record<string, { stdout: string; stderr: string; exitCode: number }>>): ShellExecutor {
  return vi.fn().mockImplementation(async (command: string) => {
    if (command.includes("gh pr diff")) {
      return overrides?.diff ?? { stdout: DIFF_OUTPUT, stderr: "", exitCode: 0 };
    }
    if (command.includes("gh pr checks")) {
      return overrides?.checks ?? { stdout: CHECKS_OUTPUT, stderr: "", exitCode: 0 };
    }
    return { stdout: "", stderr: "unknown command", exitCode: 1 };
  });
}

describe("prRoutes", () => {
  describe("GET /api/prs", () => {
    it("returns list of PRs", async () => {
      const store = makeStore();
      const exec = makeExec();
      const app = prRoutes(store, exec);
      const res = await app.request("/api/prs");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(2);
      expect(body[0].groupId).toBe("g1");
      expect(body[0].prUrl).toBe("https://github.com/acme/app/pull/42");
      expect(body[1].groupTitle).toBe("Fix CI pipeline");
    });

    it("passes projectId filter to store", async () => {
      const store = makeStore();
      const exec = makeExec();
      const app = prRoutes(store, exec);
      await app.request("/api/prs?projectId=p1");
      expect(store.listPRs).toHaveBeenCalledWith({ projectId: "p1" });
    });

    it("passes undefined when no projectId", async () => {
      const store = makeStore();
      const exec = makeExec();
      const app = prRoutes(store, exec);
      await app.request("/api/prs");
      expect(store.listPRs).toHaveBeenCalledWith(undefined);
    });
  });

  describe("GET /api/prs/:groupId", () => {
    it("returns PR detail", async () => {
      const store = makeStore();
      const exec = makeExec();
      const app = prRoutes(store, exec);
      const res = await app.request("/api/prs/g1");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.groupId).toBe("g1");
      expect(body.tasks).toHaveLength(3);
      expect(body.tasks[0].title).toBe("Create user model");
    });

    it("returns 404 for missing PR", async () => {
      const store = makeStore({
        getPRDetail: vi.fn().mockResolvedValue(null),
      });
      const exec = makeExec();
      const app = prRoutes(store, exec);
      const res = await app.request("/api/prs/nonexistent");
      expect(res.status).toBe(404);
      const body = await res.json();
      expect(body.error).toBe("PR not found");
    });

    it("passes groupId to store", async () => {
      const store = makeStore();
      const exec = makeExec();
      const app = prRoutes(store, exec);
      await app.request("/api/prs/g42");
      expect(store.getPRDetail).toHaveBeenCalledWith("g42");
    });
  });

  describe("GET /api/prs/:groupId/diff", () => {
    it("returns diff content from gh CLI", async () => {
      const store = makeStore();
      const exec = makeExec();
      const app = prRoutes(store, exec);
      const res = await app.request("/api/prs/g1/diff");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.diff).toContain("diff --git");
      expect(body.diff).toContain("authenticate");
    });

    it("returns 404 when PR not found", async () => {
      const store = makeStore({
        getPRDetail: vi.fn().mockResolvedValue(null),
      });
      const exec = makeExec();
      const app = prRoutes(store, exec);
      const res = await app.request("/api/prs/missing/diff");
      expect(res.status).toBe(404);
    });

    it("returns 502 when gh command fails", async () => {
      const store = makeStore();
      const exec = vi.fn().mockResolvedValue({ stdout: "", stderr: "not found", exitCode: 1 });
      const app = prRoutes(store, exec);
      const res = await app.request("/api/prs/g1/diff");
      expect(res.status).toBe(502);
      const body = await res.json();
      expect(body.error).toBe("Failed to get diff");
    });

    it("returns 502 when gh command throws", async () => {
      const store = makeStore();
      const exec = vi.fn().mockRejectedValue(new Error("spawn error"));
      const app = prRoutes(store, exec);
      const res = await app.request("/api/prs/g1/diff");
      expect(res.status).toBe(502);
      const body = await res.json();
      expect(body.error).toBe("Failed to execute gh command");
    });
  });

  describe("GET /api/prs/:groupId/checks", () => {
    it("returns parsed CI check status", async () => {
      const store = makeStore();
      const exec = makeExec();
      const app = prRoutes(store, exec);
      const res = await app.request("/api/prs/g1/checks");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.checks).toHaveLength(3);
      expect(body.checks[0].name).toBe("build");
      expect(body.checks[0].status).toBe("pass");
      expect(body.checks[2].name).toBe("test");
      expect(body.checks[2].status).toBe("fail");
    });

    it("returns 404 when PR not found", async () => {
      const store = makeStore({
        getPRDetail: vi.fn().mockResolvedValue(null),
      });
      const exec = makeExec();
      const app = prRoutes(store, exec);
      const res = await app.request("/api/prs/missing/checks");
      expect(res.status).toBe(404);
    });

    it("returns 502 when gh command fails with no stdout", async () => {
      const store = makeStore();
      const exec = vi.fn().mockResolvedValue({ stdout: "", stderr: "auth required", exitCode: 1 });
      const app = prRoutes(store, exec);
      const res = await app.request("/api/prs/g1/checks");
      expect(res.status).toBe(502);
    });

    it("returns 502 when gh command throws", async () => {
      const store = makeStore();
      const exec = vi.fn().mockRejectedValue(new Error("spawn error"));
      const app = prRoutes(store, exec);
      const res = await app.request("/api/prs/g1/checks");
      expect(res.status).toBe(502);
    });

    it("still returns checks when exitCode is non-zero but stdout has data", async () => {
      const store = makeStore();
      // gh pr checks returns exit code 1 when some checks fail, but still has stdout
      const exec = vi.fn().mockResolvedValue({
        stdout: "test\tfail\t5m\thttps://example.com",
        stderr: "",
        exitCode: 1,
      });
      const app = prRoutes(store, exec);
      const res = await app.request("/api/prs/g1/checks");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.checks).toHaveLength(1);
      expect(body.checks[0].status).toBe("fail");
    });
  });
});
