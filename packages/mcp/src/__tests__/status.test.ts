import { describe, it, expect, vi } from "vitest";
import { reportStatus, getActivity } from "../tools/status.js";

function mockClient() {
  return {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  };
}

describe("fennec_report_status", () => {
  it("has correct metadata", () => {
    expect(reportStatus.name).toBe("fennec_report_status");
    expect(reportStatus.description).toContain("progress");
    expect(reportStatus.inputSchema.taskId).toBeDefined();
    expect(reportStatus.inputSchema.status).toBeDefined();
  });

  it("posts a status event with all fields", async () => {
    const client = mockClient();
    const eventPayload = {
      id: 1,
      type: "task.status_report",
      payload: {
        taskId: "task-1",
        status: "implementing",
        percentage: 50,
        currentStep: "Writing tests",
        blockers: ["waiting on API spec"],
      },
      timestamp: "2026-02-26T00:00:00.000Z",
    };
    client.post.mockResolvedValue(eventPayload);

    const result = await reportStatus.handler(
      {
        taskId: "task-1",
        status: "implementing",
        percentage: 50,
        currentStep: "Writing tests",
        blockers: ["waiting on API spec"],
      },
      client,
    );

    expect(client.post).toHaveBeenCalledWith("/api/events", {
      type: "task.status_report",
      payload: {
        taskId: "task-1",
        status: "implementing",
        percentage: 50,
        currentStep: "Writing tests",
        blockers: ["waiting on API spec"],
      },
    });

    const parsed = JSON.parse(result) as typeof eventPayload;
    expect(parsed.type).toBe("task.status_report");
    expect(parsed.payload.percentage).toBe(50);
  });

  it("posts a minimal status event", async () => {
    const client = mockClient();
    client.post.mockResolvedValue({
      id: 2,
      type: "task.status_report",
      payload: { taskId: "task-2", status: "done" },
      timestamp: "2026-02-26T00:00:00.000Z",
    });

    await reportStatus.handler(
      { taskId: "task-2", status: "done" },
      client,
    );

    expect(client.post).toHaveBeenCalledWith("/api/events", {
      type: "task.status_report",
      payload: { taskId: "task-2", status: "done" },
    });
  });
});

describe("fennec_get_activity", () => {
  it("has correct metadata", () => {
    expect(getActivity.name).toBe("fennec_get_activity");
    expect(getActivity.description).toContain("activity");
    expect(getActivity.inputSchema.projectId).toBeDefined();
    expect(getActivity.inputSchema.type).toBeDefined();
    expect(getActivity.inputSchema.limit).toBeDefined();
  });

  it("fetches events without filters", async () => {
    const client = mockClient();
    const events = [
      { id: 1, type: "task.created", payload: {}, timestamp: "2026-02-26T00:00:00.000Z" },
    ];
    client.get.mockResolvedValue(events);

    const result = await getActivity.handler({}, client);

    expect(client.get).toHaveBeenCalledWith("/api/events");
    const parsed = JSON.parse(result) as typeof events;
    expect(parsed).toHaveLength(1);
    expect(parsed[0]!.type).toBe("task.created");
  });

  it("passes query parameters for filtering", async () => {
    const client = mockClient();
    client.get.mockResolvedValue([]);

    await getActivity.handler(
      { projectId: "proj-1", type: "ci.failed", limit: 10 },
      client,
    );

    expect(client.get).toHaveBeenCalledWith(
      "/api/events?projectId=proj-1&type=ci.failed&limit=10",
    );
  });

  it("passes only provided filters", async () => {
    const client = mockClient();
    client.get.mockResolvedValue([]);

    await getActivity.handler({ type: "task.status_report" }, client);

    expect(client.get).toHaveBeenCalledWith(
      "/api/events?type=task.status_report",
    );
  });
});
