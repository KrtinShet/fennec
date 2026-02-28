import { describe, it, expect, vi, beforeEach } from "vitest";
import type { WorkspaceConfig } from "@fennec/core";

vi.mock("node:child_process", () => ({
  execFile: vi.fn(),
}));

import { execFile } from "node:child_process";

const execFileMock = vi.mocked(execFile);

function mockExecFileSuccess(): void {
  execFileMock.mockImplementation(
    (_cmd: string, _args: unknown, _opts: unknown, cb?: unknown) => {
      // promisify calls execFile(cmd, args, cb) — no opts param
      const callback =
        typeof _opts === "function" ? _opts : (cb as (err: Error | null, result: { stdout: string; stderr: string }) => void);
      if (typeof callback === "function") {
        (callback as (err: null, result: { stdout: string; stderr: string }) => void)(null, { stdout: "", stderr: "" });
      }
      return {} as ReturnType<typeof execFile>;
    },
  );
}

function mockExecFileFailure(message: string): void {
  execFileMock.mockImplementation(
    (_cmd: string, _args: unknown, _opts: unknown, cb?: unknown) => {
      const callback =
        typeof _opts === "function" ? _opts : (cb as (err: Error | null) => void);
      if (typeof callback === "function") {
        const err = new Error(message) as Error & { stderr: string };
        err.stderr = message;
        (callback as (err: Error) => void)(err);
      }
      return {} as ReturnType<typeof execFile>;
    },
  );
}

describe("workspace-docker-volume", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const defaultConfig: WorkspaceConfig = {
    repoPath: "/repo",
    taskId: "task-123",
    baseBranch: "main",
  };

  it("create() runs docker volume create and docker run clone", async () => {
    mockExecFileSuccess();
    const { create } = await import("../index.js");
    const plugin = create({});

    const handle = await plugin.create(defaultConfig);

    expect(handle.taskId).toBe("task-123");
    expect(handle.path).toBe("fennec-task-123");
    expect(handle.branch).toBe("fennec/task-123");

    // First call: docker volume create
    expect(execFileMock).toHaveBeenCalledTimes(2);
    const firstCall = execFileMock.mock.calls[0]!;
    expect(firstCall[0]).toBe("docker");
    expect(firstCall[1]).toEqual(["volume", "create", "fennec-task-123"]);

    // Second call: docker run with clone
    const secondCall = execFileMock.mock.calls[1]!;
    expect(secondCall[0]).toBe("docker");
    const args = secondCall[1] as string[];
    expect(args[0]).toBe("run");
    expect(args).toContain("--rm");
    expect(args).toContain("fennec-task-123:/workspace");
    expect(args).toContain("/repo:/source:ro");
    expect(args).toContain("alpine/git");
  });

  it("create() defaults baseBranch to HEAD", async () => {
    mockExecFileSuccess();
    const { create } = await import("../index.js");
    const plugin = create({});

    await plugin.create({ repoPath: "/repo", taskId: "t1" });

    const secondCall = execFileMock.mock.calls[1]!;
    const args = secondCall[1] as string[];
    const shCmd = args[args.length - 1] as string;
    expect(shCmd).toContain("--branch HEAD");
  });

  it("create() uses custom dockerBin and cloneImage", async () => {
    mockExecFileSuccess();
    const { create } = await import("../index.js");
    const plugin = create({ dockerBin: "podman", cloneImage: "bitnami/git" });

    await plugin.create(defaultConfig);

    const firstCall = execFileMock.mock.calls[0]!;
    expect(firstCall[0]).toBe("podman");

    const secondCall = execFileMock.mock.calls[1]!;
    const args = secondCall[1] as string[];
    expect(args).toContain("bitnami/git");
  });

  it("cleanup() runs docker volume rm", async () => {
    mockExecFileSuccess();
    const { create } = await import("../index.js");
    const plugin = create({});

    await plugin.cleanup({
      taskId: "task-123",
      path: "fennec-task-123",
      branch: "fennec/task-123",
    });

    expect(execFileMock).toHaveBeenCalledTimes(1);
    const call = execFileMock.mock.calls[0]!;
    expect(call[0]).toBe("docker");
    expect(call[1]).toEqual(["volume", "rm", "fennec-task-123"]);
  });

  it("getPath() returns handle.path", async () => {
    const { create } = await import("../index.js");
    const plugin = create({});

    const path = plugin.getPath({
      taskId: "task-123",
      path: "fennec-task-123",
      branch: "fennec/task-123",
    });
    expect(path).toBe("fennec-task-123");
  });

  it("create() throws descriptive error on docker failure", async () => {
    mockExecFileFailure("Cannot connect to the Docker daemon");
    const { create } = await import("../index.js");
    const plugin = create({});

    await expect(plugin.create(defaultConfig)).rejects.toThrow(
      /docker .* failed: Cannot connect to the Docker daemon/,
    );
  });

  it("exports correct manifest and plugin module", async () => {
    const mod = await import("../index.js");
    expect(mod.manifest).toEqual({
      name: "docker-volume",
      slot: "workspace",
      version: "0.1.0",
    });
    expect(typeof mod.create).toBe("function");
    expect(mod.default).toEqual({
      manifest: mod.manifest,
      create: mod.create,
    });
  });
});
