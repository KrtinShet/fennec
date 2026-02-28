import { describe, it, expect, vi } from "vitest";
import { executeTask, executeTaskGroup } from "../tools/agents.js";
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

describe("fennec_execute_task", () => {
  it("has correct metadata", () => {
    expect(executeTask.name).toBe("fennec_execute_task");
    expect(executeTask.description).toContain("execution");
    expect(executeTask.inputSchema.taskId).toBeDefined();
  });

  it("triggers task execution", async () => {
    const execResult = { taskId: "t1", status: "running", sessionId: "s1" };
    const client = mockClient({
      post: vi.fn().mockResolvedValue(execResult),
    });

    const result = await executeTask.handler({ taskId: "t1" }, client);

    expect(client.post).toHaveBeenCalledWith("/api/tasks/t1/execute", undefined);
    const parsed = JSON.parse(result) as typeof execResult;
    expect(parsed.taskId).toBe("t1");
    expect(parsed.status).toBe("running");
  });

  it("passes plugin overrides to execution", async () => {
    const execResult = { taskId: "t1", status: "running" };
    const client = mockClient({
      post: vi.fn().mockResolvedValue(execResult),
    });

    await executeTask.handler(
      { taskId: "t1", agentPlugin: "codex", runtimePlugin: "docker" },
      client,
    );

    expect(client.post).toHaveBeenCalledWith("/api/tasks/t1/execute", {
      agentPlugin: "codex",
      runtimePlugin: "docker",
    });
  });

  it("returns error when task execution fails", async () => {
    const client = mockClient({
      post: vi.fn().mockRejectedValue(new Error("failed (409): Task is already being executed")),
    });

    const result = await executeTask.handler({ taskId: "t1" }, client);

    const parsed = JSON.parse(result) as { error: string };
    expect(parsed.error).toContain("409");
  });
});

describe("fennec_execute_task_group", () => {
  it("has correct metadata", () => {
    expect(executeTaskGroup.name).toBe("fennec_execute_task_group");
    expect(executeTaskGroup.description).toContain("Execute all tasks");
    expect(executeTaskGroup.inputSchema.groupId).toBeDefined();
  });

  it("triggers group execution", async () => {
    const execResult = { groupId: "g1", status: "executing" };
    const client = mockClient({
      post: vi.fn().mockResolvedValue(execResult),
    });

    const result = await executeTaskGroup.handler({ groupId: "g1" }, client);

    expect(client.post).toHaveBeenCalledWith("/api/task-groups/g1/execute");
    const parsed = JSON.parse(result) as typeof execResult;
    expect(parsed.groupId).toBe("g1");
  });
});
