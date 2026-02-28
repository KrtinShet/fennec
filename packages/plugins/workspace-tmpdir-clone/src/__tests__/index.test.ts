import { describe, it, expect, vi, beforeEach } from "vitest";
import type { WorkspaceConfig } from "@fennec/core";

vi.mock("node:child_process", () => ({
  execFile: vi.fn(),
}));

vi.mock("node:fs/promises", () => ({
  rm: vi.fn().mockResolvedValue(undefined),
  mkdir: vi.fn().mockResolvedValue(undefined),
}));

import { execFile } from "node:child_process";
import { rm, mkdir } from "node:fs/promises";

const execFileMock = vi.mocked(execFile);
const rmMock = vi.mocked(rm);
const mkdirMock = vi.mocked(mkdir);

function mockExecFileSuccess(): void {
  execFileMock.mockImplementation(
    (_cmd: string, _args: unknown, _opts: unknown, cb?: unknown) => {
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

describe("workspace-tmpdir-clone", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const defaultConfig: WorkspaceConfig = {
    repoPath: "/repo",
    taskId: "task-456",
    baseBranch: "main",
  };

  it("create() clones repo into temp directory with branch", async () => {
    mockExecFileSuccess();
    const { create } = await import("../index.js");
    const plugin = create({});

    const handle = await plugin.create(defaultConfig);

    expect(handle.taskId).toBe("task-456");
    expect(handle.path).toContain("fennec-task-456");
    expect(handle.branch).toBe("fennec/task-456");

    // mkdir should be called for the temp directory
    expect(mkdirMock).toHaveBeenCalledTimes(1);
    expect(mkdirMock).toHaveBeenCalledWith(
      expect.stringContaining("fennec-task-456"),
      { recursive: true },
    );

    // First git call: clone with --branch
    expect(execFileMock).toHaveBeenCalledTimes(2);
    const cloneCall = execFileMock.mock.calls[0]!;
    expect(cloneCall[0]).toBe("git");
    const cloneArgs = cloneCall[1] as string[];
    expect(cloneArgs[0]).toBe("clone");
    expect(cloneArgs).toContain("--branch");
    expect(cloneArgs).toContain("main");
    expect(cloneArgs).toContain("/repo");

    // Second git call: checkout -b
    const checkoutCall = execFileMock.mock.calls[1]!;
    expect(checkoutCall[0]).toBe("git");
    const checkoutArgs = checkoutCall[1] as string[];
    expect(checkoutArgs).toEqual(["checkout", "-b", "fennec/task-456"]);
  });

  it("create() clones without --branch when baseBranch is HEAD", async () => {
    mockExecFileSuccess();
    const { create } = await import("../index.js");
    const plugin = create({});

    await plugin.create({ repoPath: "/repo", taskId: "t1", baseBranch: "HEAD" });

    const cloneCall = execFileMock.mock.calls[0]!;
    const cloneArgs = cloneCall[1] as string[];
    expect(cloneArgs).not.toContain("--branch");
  });

  it("create() clones without --branch when baseBranch is undefined", async () => {
    mockExecFileSuccess();
    const { create } = await import("../index.js");
    const plugin = create({});

    await plugin.create({ repoPath: "/repo", taskId: "t2" });

    const cloneCall = execFileMock.mock.calls[0]!;
    const cloneArgs = cloneCall[1] as string[];
    expect(cloneArgs).not.toContain("--branch");
  });

  it("create() uses custom baseDir", async () => {
    mockExecFileSuccess();
    const { create } = await import("../index.js");
    const plugin = create({ baseDir: "/custom/tmp" });

    const handle = await plugin.create(defaultConfig);

    expect(handle.path).toBe("/custom/tmp/fennec-task-456");
  });

  it("cleanup() removes temp directory recursively", async () => {
    const { create } = await import("../index.js");
    const plugin = create({});

    await plugin.cleanup({
      taskId: "task-456",
      path: "/tmp/fennec-task-456",
      branch: "fennec/task-456",
    });

    expect(rmMock).toHaveBeenCalledTimes(1);
    expect(rmMock).toHaveBeenCalledWith("/tmp/fennec-task-456", {
      recursive: true,
      force: true,
    });
  });

  it("getPath() returns handle.path", async () => {
    const { create } = await import("../index.js");
    const plugin = create({});

    const path = plugin.getPath({
      taskId: "task-456",
      path: "/tmp/fennec-task-456",
      branch: "fennec/task-456",
    });
    expect(path).toBe("/tmp/fennec-task-456");
  });

  it("create() throws descriptive error on git failure", async () => {
    mockExecFileFailure("repository not found");
    const { create } = await import("../index.js");
    const plugin = create({});

    await expect(plugin.create(defaultConfig)).rejects.toThrow(
      /git .* failed: repository not found/,
    );
  });

  it("exports correct manifest and plugin module", async () => {
    const mod = await import("../index.js");
    expect(mod.manifest).toEqual({
      name: "tmpdir-clone",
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
