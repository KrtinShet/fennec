import { describe, it, expect, vi } from "vitest";
import { createTask, listTasks, updateTask, getDependencies } from "../tools/tasks.js";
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

describe("fennec_create_task", () => {
  it("has correct metadata", () => {
    expect(createTask.name).toBe("fennec_create_task");
    expect(createTask.description).toContain("Create");
    expect(createTask.inputSchema.projectId).toBeDefined();
    expect(createTask.inputSchema.title).toBeDefined();
  });

  it("validates project exists before creating", async () => {
    const client = mockClient({
      get: vi.fn().mockRejectedValue(new Error("failed (404)")),
    });

    const result = await createTask.handler(
      { projectId: "bad-id", title: "Test" },
      client,
    );

    const parsed = JSON.parse(result) as { error: string };
    expect(parsed.error).toContain("bad-id");
    expect(parsed.error).toContain("not found");
    expect(client.post).not.toHaveBeenCalled();
  });

  it("creates task with required fields", async () => {
    const created = { id: "t1", projectId: "p1", title: "My Task", status: "pending" };
    const client = mockClient({
      get: vi.fn().mockResolvedValue({ id: "p1", name: "Proj" }),
      post: vi.fn().mockResolvedValue(created),
    });

    const result = await createTask.handler(
      { projectId: "p1", title: "My Task" },
      client,
    );

    expect(client.get).toHaveBeenCalledWith("/api/projects/p1");
    expect(client.post).toHaveBeenCalledWith("/api/tasks", {
      projectId: "p1",
      title: "My Task",
    });

    const parsed = JSON.parse(result) as typeof created;
    expect(parsed.id).toBe("t1");
    expect(parsed.title).toBe("My Task");
  });

  it("passes optional fields when provided", async () => {
    const client = mockClient({
      get: vi.fn().mockResolvedValue({ id: "p1" }),
      post: vi.fn().mockResolvedValue({ id: "t2" }),
    });

    await createTask.handler(
      { projectId: "p1", title: "Task", description: "Desc", priority: "high" },
      client,
    );

    expect(client.post).toHaveBeenCalledWith("/api/tasks", {
      projectId: "p1",
      title: "Task",
      description: "Desc",
      priority: "high",
    });
  });
});

describe("fennec_list_tasks", () => {
  it("has correct metadata", () => {
    expect(listTasks.name).toBe("fennec_list_tasks");
    expect(listTasks.description).toContain("List");
  });

  it("lists all tasks without filters", async () => {
    const tasks = [{ id: "t1" }, { id: "t2" }];
    const client = mockClient({
      get: vi.fn().mockResolvedValue(tasks),
    });

    const result = await listTasks.handler({}, client);
    expect(client.get).toHaveBeenCalledWith("/api/tasks");

    const parsed = JSON.parse(result) as unknown[];
    expect(parsed).toHaveLength(2);
  });

  it("applies projectId filter", async () => {
    const client = mockClient({
      get: vi.fn().mockResolvedValue([]),
    });

    await listTasks.handler({ projectId: "p1" }, client);
    expect(client.get).toHaveBeenCalledWith("/api/tasks?projectId=p1");
  });

  it("applies status filter", async () => {
    const client = mockClient({
      get: vi.fn().mockResolvedValue([]),
    });

    await listTasks.handler({ status: "done" }, client);
    expect(client.get).toHaveBeenCalledWith("/api/tasks?status=done");
  });

  it("applies priority filter", async () => {
    const client = mockClient({
      get: vi.fn().mockResolvedValue([]),
    });

    await listTasks.handler({ priority: "high" }, client);
    expect(client.get).toHaveBeenCalledWith("/api/tasks?priority=high");
  });

  it("applies multiple filters", async () => {
    const client = mockClient({
      get: vi.fn().mockResolvedValue([]),
    });

    await listTasks.handler({ projectId: "p1", status: "open" }, client);
    expect(client.get).toHaveBeenCalledWith(
      "/api/tasks?projectId=p1&status=open",
    );
  });
});

describe("fennec_update_task", () => {
  it("has correct metadata", () => {
    expect(updateTask.name).toBe("fennec_update_task");
    expect(updateTask.description).toContain("Update");
    expect(updateTask.inputSchema.taskId).toBeDefined();
  });

  it("returns error when no fields to update", async () => {
    const client = mockClient();

    const result = await updateTask.handler({ taskId: "t1" }, client);
    const parsed = JSON.parse(result) as { error: string };
    expect(parsed.error).toContain("No fields to update");
    expect(client.patch).not.toHaveBeenCalled();
  });

  it("updates status", async () => {
    const updated = { id: "t1", status: "done" };
    const client = mockClient({
      patch: vi.fn().mockResolvedValue(updated),
    });

    const result = await updateTask.handler(
      { taskId: "t1", status: "done" },
      client,
    );

    expect(client.patch).toHaveBeenCalledWith("/api/tasks/t1", { status: "done" });
    const parsed = JSON.parse(result) as typeof updated;
    expect(parsed.status).toBe("done");
  });

  it("updates multiple fields", async () => {
    const client = mockClient({
      patch: vi.fn().mockResolvedValue({ id: "t1" }),
    });

    await updateTask.handler(
      {
        taskId: "t1",
        description: "New desc",
        priority: "high",
        acceptanceCriteria: "Must pass tests",
      },
      client,
    );

    expect(client.patch).toHaveBeenCalledWith("/api/tasks/t1", {
      description: "New desc",
      priority: "high",
      acceptanceCriteria: "Must pass tests",
    });
  });
});

describe("fennec_get_dependencies", () => {
  it("has correct metadata", () => {
    expect(getDependencies.name).toBe("fennec_get_dependencies");
    expect(getDependencies.description).toContain("dependenc");
    expect(getDependencies.inputSchema.taskId).toBeDefined();
  });

  it("returns dependency info for a task", async () => {
    const deps = {
      dependsOn: [{ id: "t1", title: "Setup" }],
      blockedBy: [{ id: "t3", title: "Deploy" }],
    };
    const client = mockClient({
      get: vi.fn().mockResolvedValue(deps),
    });

    const result = await getDependencies.handler({ taskId: "t2" }, client);
    expect(client.get).toHaveBeenCalledWith("/api/tasks/t2/dependencies");

    const parsed = JSON.parse(result) as {
      dependsOn: { id: string; title: string }[];
      blockedBy: { id: string; title: string }[];
    };
    expect(parsed.dependsOn).toHaveLength(1);
    expect(parsed.dependsOn[0]?.title).toBe("Setup");
    expect(parsed.blockedBy).toHaveLength(1);
    expect(parsed.blockedBy[0]?.title).toBe("Deploy");
  });

  it("returns empty arrays when no dependencies", async () => {
    const deps = { dependsOn: [], blockedBy: [] };
    const client = mockClient({
      get: vi.fn().mockResolvedValue(deps),
    });

    const result = await getDependencies.handler({ taskId: "t1" }, client);
    expect(client.get).toHaveBeenCalledWith("/api/tasks/t1/dependencies");

    const parsed = JSON.parse(result) as {
      dependsOn: unknown[];
      blockedBy: unknown[];
    };
    expect(parsed.dependsOn).toEqual([]);
    expect(parsed.blockedBy).toEqual([]);
  });
});
