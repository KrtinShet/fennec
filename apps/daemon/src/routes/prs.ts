import { Hono } from "hono";

// --- Types ---

export interface PRListItem {
  groupId: string;
  groupTitle: string;
  projectId: string;
  prUrl: string;
  taskCount: number;
  completedTasks: number;
  failedTasks: number;
  totalCost: string;
  createdAt: string;
}

export interface PRDetail extends PRListItem {
  tasks: Array<{
    id: string;
    title: string;
    status: string;
    priority: string;
  }>;
}

// --- Store interface ---

export interface PRStoreRoutes {
  listPRs(filter?: { projectId?: string }): Promise<PRListItem[]>;
  getPRDetail(groupId: string): Promise<PRDetail | null>;
}

// --- Shell executor interface (for testability) ---

export type ShellExecutor = (command: string) => Promise<{ stdout: string; stderr: string; exitCode: number }>;

// --- Routes ---

export function prRoutes(store: PRStoreRoutes, exec: ShellExecutor): Hono {
  const app = new Hono();

  app.get("/api/prs", async (c) => {
    const projectId = c.req.query("projectId");
    const prs = await store.listPRs(projectId ? { projectId } : undefined);
    return c.json(prs);
  });

  app.get("/api/prs/:groupId", async (c) => {
    const groupId = c.req.param("groupId");
    const detail = await store.getPRDetail(groupId);
    if (!detail) return c.json({ error: "PR not found" }, 404);
    return c.json(detail);
  });

  app.get("/api/prs/:groupId/diff", async (c) => {
    const groupId = c.req.param("groupId");
    const detail = await store.getPRDetail(groupId);
    if (!detail) return c.json({ error: "PR not found" }, 404);

    // Extract PR URL and get diff via gh CLI
    const prUrl = detail.prUrl;
    try {
      const result = await exec(`gh pr diff "${prUrl}"`);
      if (result.exitCode !== 0) {
        return c.json({ error: "Failed to get diff", stderr: result.stderr }, 502);
      }
      return c.json({ diff: result.stdout });
    } catch {
      return c.json({ error: "Failed to execute gh command" }, 502);
    }
  });

  app.get("/api/prs/:groupId/checks", async (c) => {
    const groupId = c.req.param("groupId");
    const detail = await store.getPRDetail(groupId);
    if (!detail) return c.json({ error: "PR not found" }, 404);

    const prUrl = detail.prUrl;
    try {
      const result = await exec(`gh pr checks "${prUrl}"`);
      if (result.exitCode !== 0 && !result.stdout) {
        return c.json({ error: "Failed to get checks", stderr: result.stderr }, 502);
      }
      // Parse gh pr checks output into structured data
      const lines = result.stdout.trim().split("\n").filter(Boolean);
      const checks = lines.map((line) => {
        const parts = line.split("\t");
        return {
          name: parts[0]?.trim() ?? "",
          status: parts[1]?.trim() ?? "",
          detail: parts[2]?.trim() ?? "",
          url: parts[3]?.trim() ?? "",
        };
      });
      return c.json({ checks });
    } catch {
      return c.json({ error: "Failed to execute gh command" }, 502);
    }
  });

  return app;
}
