import { describe, it, expect, vi } from "vitest";
import {
  executeTask,
  getAgentStatus,
  sendToAgent,
  killAgent,
} from "../tools/agents.js";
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

    expect(client.post).toHaveBeenCalledWith("/api/tasks/t1/execute");
    const parsed = JSON.parse(result) as typeof execResult;
    expect(parsed.taskId).toBe("t1");
    expect(parsed.status).toBe("running");
  });

  it("returns error when task execution fails", async () => {
    const client = mockClient({
      post: vi.fn().mockRejectedValue(new Error("failed (409): Task is already being executed")),
    });

    const result = await executeTask.handler({ taskId: "t1" }, client);

    const parsed = JSON.parse(result) as { error: string };
    expect(parsed.error).toContain("409");
  });

  it("returns error when task not found", async () => {
    const client = mockClient({
      post: vi.fn().mockRejectedValue(new Error("failed (404): Task not found")),
    });

    const result = await executeTask.handler({ taskId: "bad-id" }, client);

    const parsed = JSON.parse(result) as { error: string };
    expect(parsed.error).toContain("404");
  });
});

describe("fennec_get_agent_status", () => {
  it("has correct metadata", () => {
    expect(getAgentStatus.name).toBe("fennec_get_agent_status");
    expect(getAgentStatus.description).toContain("status");
    expect(getAgentStatus.inputSchema.sessionId).toBeDefined();
  });

  it("lists all agents when no sessionId provided", async () => {
    const agents = [
      { sessionId: "s1", taskId: "t1", status: "running" },
      { sessionId: "s2", taskId: "t2", status: "idle" },
    ];
    const client = mockClient({
      get: vi.fn().mockResolvedValue(agents),
    });

    const result = await getAgentStatus.handler({}, client);

    expect(client.get).toHaveBeenCalledWith("/api/agents");
    const parsed = JSON.parse(result) as typeof agents;
    expect(parsed).toHaveLength(2);
  });

  it("filters by sessionId when provided", async () => {
    const agents = [
      { sessionId: "s1", taskId: "t1", status: "running" },
      { sessionId: "s2", taskId: "t2", status: "idle" },
    ];
    const client = mockClient({
      get: vi.fn().mockResolvedValue(agents),
    });

    const result = await getAgentStatus.handler({ sessionId: "s1" }, client);

    const parsed = JSON.parse(result) as { sessionId: string };
    expect(parsed.sessionId).toBe("s1");
  });

  it("returns error when sessionId not found", async () => {
    const client = mockClient({
      get: vi.fn().mockResolvedValue([]),
    });

    const result = await getAgentStatus.handler(
      { sessionId: "nonexistent" },
      client,
    );

    const parsed = JSON.parse(result) as { error: string };
    expect(parsed.error).toContain("nonexistent");
    expect(parsed.error).toContain("not found");
  });
});

describe("fennec_send_to_agent", () => {
  it("has correct metadata", () => {
    expect(sendToAgent.name).toBe("fennec_send_to_agent");
    expect(sendToAgent.description).toContain("message");
    expect(sendToAgent.inputSchema.sessionId).toBeDefined();
    expect(sendToAgent.inputSchema.message).toBeDefined();
  });

  it("sends message to agent", async () => {
    const client = mockClient({
      post: vi.fn().mockResolvedValue({ ok: true }),
    });

    const result = await sendToAgent.handler(
      { sessionId: "s1", message: "Update your approach" },
      client,
    );

    expect(client.post).toHaveBeenCalledWith("/api/agents/s1/send", {
      message: "Update your approach",
    });
    const parsed = JSON.parse(result) as { ok: boolean };
    expect(parsed.ok).toBe(true);
  });

  it("returns error when agent not found", async () => {
    const client = mockClient({
      post: vi
        .fn()
        .mockRejectedValue(new Error("failed (404): Agent not found")),
    });

    const result = await sendToAgent.handler(
      { sessionId: "bad-id", message: "hello" },
      client,
    );

    const parsed = JSON.parse(result) as { error: string };
    expect(parsed.error).toContain("404");
  });
});

describe("fennec_kill_agent", () => {
  it("has correct metadata", () => {
    expect(killAgent.name).toBe("fennec_kill_agent");
    expect(killAgent.description).toContain("Kill");
    expect(killAgent.inputSchema.sessionId).toBeDefined();
  });

  it("kills agent successfully", async () => {
    const client = mockClient({
      delete: vi.fn().mockResolvedValue({ ok: true }),
    });

    const result = await killAgent.handler({ sessionId: "s1" }, client);

    expect(client.delete).toHaveBeenCalledWith("/api/agents/s1");
    const parsed = JSON.parse(result) as { ok: boolean };
    expect(parsed.ok).toBe(true);
  });

  it("returns error when agent not found", async () => {
    const client = mockClient({
      delete: vi
        .fn()
        .mockRejectedValue(new Error("failed (404): Agent not found")),
    });

    const result = await killAgent.handler({ sessionId: "bad-id" }, client);

    const parsed = JSON.parse(result) as { error: string };
    expect(parsed.error).toContain("404");
  });
});
