import { describe, it, expect, vi } from "vitest";
import { executeCode } from "../executor.js";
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

describe("executeCode", () => {
  it("returns JSON-stringified result from return statement", async () => {
    const client = mockClient({
      get: vi.fn().mockResolvedValue([{ id: "p1", name: "Test" }]),
    });

    const result = await executeCode(
      `return await fennec.projects.list();`,
      client,
    );

    const parsed = JSON.parse(result) as unknown[];
    expect(parsed).toEqual([{ id: "p1", name: "Test" }]);
    expect(client.get).toHaveBeenCalledWith("/api/projects");
  });

  it("returns console.log output when no return value", async () => {
    const client = mockClient();

    const result = await executeCode(
      `console.log("hello"); console.log("world");`,
      client,
    );

    expect(result).toBe("hello\nworld");
  });

  it("returns OK when no return and no console output", async () => {
    const client = mockClient();

    const result = await executeCode(
      `const x = 1;`,
      client,
    );

    expect(result).toBe("OK");
  });

  it("captures console.warn with [warn] prefix", async () => {
    const client = mockClient();

    const result = await executeCode(
      `console.warn("heads up");`,
      client,
    );

    expect(result).toBe("[warn] heads up");
  });

  it("captures console.error with [error] prefix", async () => {
    const client = mockClient();

    const result = await executeCode(
      `console.error("oops");`,
      client,
    );

    expect(result).toBe("[error] oops");
  });

  it("handles errors from proxy calls", async () => {
    const client = mockClient({
      get: vi.fn().mockRejectedValue(new Error("Daemon API GET /api/projects failed (500): Internal Server Error")),
    });

    const result = await executeCode(
      `return await fennec.projects.list();`,
      client,
    );

    expect(result).toContain("Error:");
    expect(result).toContain("500");
  });

  it("handles syntax errors in user code", async () => {
    const client = mockClient();

    const result = await executeCode(
      `return {{{;`,
      client,
    );

    expect(result).toContain("Error:");
  });

  it("handles runtime errors in user code", async () => {
    const client = mockClient();

    const result = await executeCode(
      `throw new Error("user error");`,
      client,
    );

    expect(result).toContain("Error: user error");
  });

  it("can chain multiple proxy calls", async () => {
    const client = mockClient({
      post: vi.fn()
        .mockResolvedValueOnce({ id: "t1", title: "New Task" })
        .mockResolvedValueOnce({ id: "d1", title: "Decision" }),
    });

    const result = await executeCode(
      `
      const task = await fennec.tasks.create({ projectId: "p1", title: "New Task" });
      await fennec.decisions.log({ projectId: "p1", title: "Decision" });
      return task;
      `,
      client,
    );

    const parsed = JSON.parse(result) as { id: string };
    expect(parsed.id).toBe("t1");
    expect(client.post).toHaveBeenCalledTimes(2);
  });

  it("supports Promise.all for parallel calls", async () => {
    const client = mockClient({
      get: vi.fn()
        .mockResolvedValueOnce([{ id: "t1" }])
        .mockResolvedValueOnce([{ id: "d1" }]),
    });

    const result = await executeCode(
      `
      const [tasks, decisions] = await Promise.all([
        fennec.tasks.list({ projectId: "p1" }),
        fennec.decisions.list({ projectId: "p1" }),
      ]);
      return { taskCount: tasks.length, decisionCount: decisions.length };
      `,
      client,
    );

    const parsed = JSON.parse(result) as { taskCount: number; decisionCount: number };
    expect(parsed.taskCount).toBe(1);
    expect(parsed.decisionCount).toBe(1);
  });

  it("provides fennec proxy in scope", async () => {
    const client = mockClient({
      get: vi.fn().mockResolvedValue([]),
    });

    const result = await executeCode(
      `return typeof fennec;`,
      client,
    );

    expect(JSON.parse(result)).toBe("object");
  });

  it("provides console in scope", async () => {
    const client = mockClient();

    const result = await executeCode(
      `console.log("test"); return typeof console;`,
      client,
    );

    expect(JSON.parse(result)).toBe("object");
  });

  it("JSON stringify handles complex objects", async () => {
    const client = mockClient({
      get: vi.fn().mockResolvedValue({ id: "p1", nested: { a: 1, b: [2, 3] } }),
    });

    const result = await executeCode(
      `return await fennec.projects.get("p1");`,
      client,
    );

    const parsed = JSON.parse(result) as { id: string; nested: { a: number; b: number[] } };
    expect(parsed.nested.b).toEqual([2, 3]);
  });
});
