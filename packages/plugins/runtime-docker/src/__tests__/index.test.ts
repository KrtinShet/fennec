import { describe, it, expect, vi, beforeEach, type Mock } from "vitest";
import type { RuntimeCreateConfig } from "@fennec/core";

// Mock child_process before importing the module
vi.mock("node:child_process", () => ({
  spawn: vi.fn(),
}));

import { spawn } from "node:child_process";
import { EventEmitter } from "node:events";
import { create, manifest } from "../index.js";
import type { DockerRuntime } from "../index.js";

// --- Helpers ---

interface MockProc extends EventEmitter {
  stdin: { writable: boolean; write: Mock; end: Mock };
  stdout: EventEmitter;
  stderr: EventEmitter;
  pid: number;
  kill: Mock;
}

function createMockProc(pid = 12345): MockProc {
  const proc = new EventEmitter() as MockProc;
  proc.stdin = { writable: true, write: vi.fn(), end: vi.fn() };
  proc.stdout = new EventEmitter();
  proc.stderr = new EventEmitter();
  proc.pid = pid;
  proc.kill = vi.fn();
  return proc;
}

function makeConfig(
  overrides: Partial<RuntimeCreateConfig> = {},
): RuntimeCreateConfig {
  return {
    sessionId: `test-${Date.now()}`,
    workspacePath: "/tmp/workspace",
    launchCommand: "node",
    args: ["app.js"],
    environment: { NODE_ENV: "production" },
    ...overrides,
  };
}

describe("DockerRuntime", () => {
  let runtime: DockerRuntime;
  let mockProc: MockProc;

  beforeEach(() => {
    vi.clearAllMocks();
    mockProc = createMockProc();
    (spawn as Mock).mockReturnValue(mockProc);
    runtime = create({});
  });

  // ---- create() ----

  describe("create()", () => {
    it("spawns docker run with correct arguments", async () => {
      const config = makeConfig();
      const handle = await runtime.create(config);

      expect(spawn).toHaveBeenCalledWith(
        "docker",
        expect.arrayContaining([
          "run",
          "-i",
          "--rm",
          "-v",
          "/tmp/workspace:/workspace",
          "-w",
          "/workspace",
          "-e",
          "NODE_ENV=production",
          "node:22-slim",
          "node",
          "app.js",
        ]),
        { stdio: ["pipe", "pipe", "pipe"] },
      );
      expect(handle.id).toBe(config.sessionId);
      expect(handle.runtimeName).toBe("docker");
      expect(handle.data.pid).toBe(12345);
    });

    it("uses custom image and mount path", async () => {
      runtime = create({ image: "python:3.12", mountPath: "/app" });
      const config = makeConfig();
      await runtime.create(config);

      const args = (spawn as Mock).mock.calls[0]![1] as string[];
      expect(args).toContain("python:3.12");
      expect(args).toContain("/tmp/workspace:/app");
      expect(args).toContain("/app");
    });

    it("uses custom docker binary", async () => {
      runtime = create({ dockerBin: "/usr/local/bin/docker" });
      const config = makeConfig();
      await runtime.create(config);

      expect(spawn).toHaveBeenCalledWith(
        "/usr/local/bin/docker",
        expect.any(Array),
        expect.any(Object),
      );
    });

    it("includes extra docker args", async () => {
      runtime = create({ extraDockerArgs: ["--network", "host", "--memory", "4g"] });
      const config = makeConfig();
      await runtime.create(config);

      const args = (spawn as Mock).mock.calls[0]![1] as string[];
      expect(args).toContain("--network");
      expect(args).toContain("host");
      expect(args).toContain("--memory");
      expect(args).toContain("4g");
    });

    it("builds environment flags from config.environment", async () => {
      const config = makeConfig({
        environment: { FOO: "bar", BAZ: "qux" },
      });
      await runtime.create(config);

      const args = (spawn as Mock).mock.calls[0]![1] as string[];
      const envIdx1 = args.indexOf("FOO=bar");
      const envIdx2 = args.indexOf("BAZ=qux");
      // Both env vars should be preceded by "-e"
      expect(envIdx1).toBeGreaterThan(0);
      expect(args[envIdx1 - 1]).toBe("-e");
      expect(envIdx2).toBeGreaterThan(0);
      expect(args[envIdx2 - 1]).toBe("-e");
    });

    it("closes stdin when closeStdin is true", async () => {
      const config = makeConfig({ closeStdin: true });
      await runtime.create(config);

      expect(mockProc.stdin.end).toHaveBeenCalled();
    });

    it("does not close stdin by default", async () => {
      const config = makeConfig();
      await runtime.create(config);

      expect(mockProc.stdin.end).not.toHaveBeenCalled();
    });
  });

  // ---- destroy() ----

  describe("destroy()", () => {
    it("sends SIGTERM to the docker process", async () => {
      const config = makeConfig();
      const handle = await runtime.create(config);

      // Simulate exit after SIGTERM
      mockProc.kill.mockImplementation(() => {
        process.nextTick(() => mockProc.emit("exit", 0));
      });

      await runtime.destroy(handle);

      expect(mockProc.kill).toHaveBeenCalledWith("SIGTERM");
    });

    it("is a no-op for unknown handle", async () => {
      await runtime.destroy({ id: "nonexistent", runtimeName: "docker", data: {} });
      // Should not throw
    });

    it("cleans up already-exited process without killing", async () => {
      const config = makeConfig();
      const handle = await runtime.create(config);

      // Simulate process exit
      mockProc.emit("exit", 0);

      await runtime.destroy(handle);
      expect(mockProc.kill).not.toHaveBeenCalled();
      expect(await runtime.isAlive(handle)).toBe(false);
    });

    it("sends SIGKILL after grace period if SIGTERM is ignored", async () => {
      runtime = create({ killGracePeriod: 50 });
      mockProc = createMockProc();
      (spawn as Mock).mockReturnValue(mockProc);

      const config = makeConfig();
      const handle = await runtime.create(config);

      // SIGTERM is ignored, SIGKILL triggers exit
      mockProc.kill.mockImplementation((signal: string) => {
        if (signal === "SIGKILL") {
          process.nextTick(() => mockProc.emit("exit", -1));
        }
      });

      await runtime.destroy(handle);

      const signals = mockProc.kill.mock.calls.map((c: unknown[]) => c[0]);
      expect(signals).toContain("SIGTERM");
      expect(signals).toContain("SIGKILL");
    });
  });

  // ---- sendMessage() ----

  describe("sendMessage()", () => {
    it("writes to docker process stdin", async () => {
      const config = makeConfig();
      const handle = await runtime.create(config);

      await runtime.sendMessage(handle, "hello\n");

      expect(mockProc.stdin.write).toHaveBeenCalledWith("hello\n");
    });

    it("throws when process has exited", async () => {
      const config = makeConfig();
      const handle = await runtime.create(config);

      mockProc.emit("exit", 0);

      await expect(
        runtime.sendMessage(handle, "too late"),
      ).rejects.toThrow(/already exited/);
    });

    it("throws for unknown handle", async () => {
      await expect(
        runtime.sendMessage({ id: "nope", runtimeName: "docker", data: {} }, "hi"),
      ).rejects.toThrow(/No running process/);
    });
  });

  // ---- isAlive() ----

  describe("isAlive()", () => {
    it("returns true while process is running", async () => {
      const config = makeConfig();
      const handle = await runtime.create(config);

      expect(await runtime.isAlive(handle)).toBe(true);
    });

    it("returns false after process exits", async () => {
      const config = makeConfig();
      const handle = await runtime.create(config);

      mockProc.emit("exit", 0);

      expect(await runtime.isAlive(handle)).toBe(false);
    });

    it("returns false for unknown handle", async () => {
      expect(
        await runtime.isAlive({ id: "unknown", runtimeName: "docker", data: {} }),
      ).toBe(false);
    });
  });

  // ---- getOutput() ----

  describe("getOutput()", () => {
    it("captures stdout content via ring buffer", async () => {
      const config = makeConfig();
      const handle = await runtime.create(config);

      // Simulate stdout data
      mockProc.stdout.emit("data", Buffer.from("line1\nline2\n"));

      const output = await runtime.getOutput(handle);
      expect(output).toContain("line1");
      expect(output).toContain("line2");
    });

    it("returns limited lines when requested", async () => {
      const config = makeConfig();
      const handle = await runtime.create(config);

      mockProc.stdout.emit("data", Buffer.from("a\nb\nc\nd\ne\n"));

      const last2 = await runtime.getOutput(handle, 2);
      const lines = last2.split("\n").filter(Boolean);
      expect(lines).toEqual(["d", "e"]);
    });

    it("respects maxOutputLines ring buffer", async () => {
      runtime = create({ maxOutputLines: 3 });
      mockProc = createMockProc();
      (spawn as Mock).mockReturnValue(mockProc);

      const config = makeConfig();
      const handle = await runtime.create(config);

      mockProc.stdout.emit("data", Buffer.from("1\n2\n3\n4\n5\n"));

      const output = await runtime.getOutput(handle);
      const lines = output.split("\n").filter(Boolean);
      expect(lines).toEqual(["3", "4", "5"]);
    });

    it("throws for unknown handle", async () => {
      await expect(
        runtime.getOutput({ id: "nope", runtimeName: "docker", data: {} }),
      ).rejects.toThrow(/No running process/);
    });
  });

  // ---- onOutput() ----

  describe("onOutput()", () => {
    it("receives output events", async () => {
      const config = makeConfig();
      const handle = await runtime.create(config);

      const received: Array<{ data: string; stream: string }> = [];
      runtime.onOutput!(handle, (data, stream) => {
        received.push({ data, stream });
      });

      mockProc.stdout.emit("data", Buffer.from("hello\n"));
      mockProc.stderr.emit("data", Buffer.from("warn\n"));

      expect(received).toHaveLength(2);
      expect(received[0]).toEqual({ data: "hello\n", stream: "stdout" });
      expect(received[1]).toEqual({ data: "warn\n", stream: "stderr" });
    });

    it("unsubscribe stops events", async () => {
      const config = makeConfig();
      const handle = await runtime.create(config);

      const received: string[] = [];
      const unsub = runtime.onOutput!(handle, (data) => {
        received.push(data);
      });

      mockProc.stdout.emit("data", Buffer.from("first\n"));
      unsub();
      mockProc.stdout.emit("data", Buffer.from("second\n"));

      expect(received).toHaveLength(1);
      expect(received[0]).toBe("first\n");
    });

    it("returns noop for unknown handle", () => {
      const unsub = runtime.onOutput!(
        { id: "ghost", runtimeName: "docker", data: {} },
        () => {},
      );
      expect(typeof unsub).toBe("function");
      unsub(); // should not throw
    });
  });

  // ---- onExit() ----

  describe("onExit()", () => {
    it("fires on process exit with code", async () => {
      const config = makeConfig();
      const handle = await runtime.create(config);

      let exitCode: number | null = null;
      runtime.onExit!(handle, (code) => {
        exitCode = code;
      });

      mockProc.emit("exit", 42);

      expect(exitCode).toBe(42);
    });

    it("fires on process error", async () => {
      const config = makeConfig();
      const handle = await runtime.create(config);

      let exitCode: number | null = null;
      runtime.onExit!(handle, (code) => {
        exitCode = code;
      });

      mockProc.emit("error", new Error("spawn failed"));

      expect(exitCode).toBe(-1);
    });

    it("unsubscribe stops events", async () => {
      const config = makeConfig();
      const handle = await runtime.create(config);

      let called = false;
      const unsub = runtime.onExit!(handle, () => {
        called = true;
      });

      unsub();
      mockProc.emit("exit", 0);

      expect(called).toBe(false);
    });

    it("returns noop for unknown handle", () => {
      const unsub = runtime.onExit!(
        { id: "phantom", runtimeName: "docker", data: {} },
        () => {},
      );
      expect(typeof unsub).toBe("function");
      unsub(); // should not throw
    });
  });

  // ---- activeCount ----

  describe("activeCount", () => {
    it("tracks number of active processes", async () => {
      expect(runtime.activeCount).toBe(0);

      const handle1 = await runtime.create(makeConfig({ sessionId: "s1" }));
      expect(runtime.activeCount).toBe(1);

      const handle2 = await runtime.create(
        makeConfig({ sessionId: "s2" }),
      );
      expect(runtime.activeCount).toBe(2);

      // Simulate exit
      mockProc.emit("exit", 0);
      await runtime.destroy(handle2);
      expect(runtime.activeCount).toBe(1);

      // Create fresh mock for first handle's destroy
      const firstState = (runtime as unknown as { destroy: (h: { id: string; runtimeName: string; data: Record<string, unknown> }) => Promise<void> });
      await firstState.destroy(handle1);
    });
  });

  // ---- Plugin module shape ----

  describe("plugin module", () => {
    it("exports correct manifest", () => {
      expect(manifest).toEqual({
        name: "docker",
        slot: "runtime",
        version: "0.1.0",
      });
    });

    it("exports correct default module", async () => {
      const mod = await import("../index.js");
      expect(mod.default).toEqual({
        manifest: mod.manifest,
        create: mod.create,
      });
    });

    it("create function returns a runtime plugin", () => {
      const plugin = create({});
      expect(plugin.name).toBe("docker");
      expect(typeof plugin.create).toBe("function");
      expect(typeof plugin.destroy).toBe("function");
      expect(typeof plugin.sendMessage).toBe("function");
      expect(typeof plugin.getOutput).toBe("function");
      expect(typeof plugin.isAlive).toBe("function");
      expect(typeof plugin.onOutput).toBe("function");
      expect(typeof plugin.onExit).toBe("function");
    });
  });
});
