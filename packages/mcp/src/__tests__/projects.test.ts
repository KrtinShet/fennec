import { describe, it, expect, vi } from "vitest";
import { listProjects, getProject, scanProject } from "../tools/projects.js";
import type { DaemonClient } from "../types.js";

function mockClient(overrides: Partial<DaemonClient> = {}): DaemonClient {
  return {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
    ...overrides,
  };
}

describe("fennec_list_projects", () => {
  it("has correct metadata", () => {
    expect(listProjects.name).toBe("fennec_list_projects");
    expect(listProjects.description).toContain("List");
    expect(listProjects.inputSchema).toEqual({});
  });

  it("calls GET /api/projects and returns JSON", async () => {
    const projects = [
      { id: "p1", name: "fennec", repoPath: "/code/fennec" },
      { id: "p2", name: "other", repoPath: "/code/other" },
    ];
    const client = mockClient({ get: vi.fn().mockResolvedValue(projects) });

    const result = await listProjects.handler({}, client);

    expect(client.get).toHaveBeenCalledWith("/api/projects");
    const parsed = JSON.parse(result) as unknown[];
    expect(parsed).toHaveLength(2);
  });
});

describe("fennec_get_project", () => {
  it("has correct metadata", () => {
    expect(getProject.name).toBe("fennec_get_project");
    expect(getProject.description).toContain("details");
    expect(getProject.inputSchema.projectId).toBeDefined();
  });

  it("calls GET /api/projects/:id and returns JSON", async () => {
    const project = {
      id: "p1",
      name: "fennec",
      repoPath: "/code/fennec",
      config: { scanResult: { techStack: ["typescript"] } },
    };
    const client = mockClient({ get: vi.fn().mockResolvedValue(project) });

    const result = await getProject.handler({ projectId: "p1" }, client);

    expect(client.get).toHaveBeenCalledWith("/api/projects/p1");
    const parsed = JSON.parse(result) as { id: string; name: string };
    expect(parsed.id).toBe("p1");
    expect(parsed.name).toBe("fennec");
  });

  it("propagates errors for missing projects", async () => {
    const client = mockClient({
      get: vi.fn().mockRejectedValue(new Error("Daemon API GET /api/projects/missing failed (404): ")),
    });

    await expect(getProject.handler({ projectId: "missing" }, client)).rejects.toThrow(
      "failed (404)",
    );
  });
});

describe("fennec_scan_project", () => {
  it("has correct metadata", () => {
    expect(scanProject.name).toBe("fennec_scan_project");
    expect(scanProject.description).toContain("scan");
    expect(scanProject.inputSchema.projectId).toBeDefined();
  });

  it("calls POST /api/projects/:id/scan and returns scan results", async () => {
    const scanResult = {
      scanResult: {
        techStack: ["typescript", "react"],
        packageManager: "pnpm",
        frameworks: ["hono", "vite"],
      },
      project: { id: "p1", name: "fennec" },
    };
    const client = mockClient({ post: vi.fn().mockResolvedValue(scanResult) });

    const result = await scanProject.handler({ projectId: "p1" }, client);

    expect(client.post).toHaveBeenCalledWith("/api/projects/p1/scan");
    const parsed = JSON.parse(result) as { scanResult: { techStack: string[] } };
    expect(parsed.scanResult.techStack).toContain("typescript");
  });

  it("propagates errors for missing projects", async () => {
    const client = mockClient({
      post: vi.fn().mockRejectedValue(new Error("Daemon API POST /api/projects/missing/scan failed (404): ")),
    });

    await expect(scanProject.handler({ projectId: "missing" }, client)).rejects.toThrow(
      "failed (404)",
    );
  });
});
