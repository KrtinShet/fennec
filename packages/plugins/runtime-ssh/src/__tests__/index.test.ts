import { describe, it, expect, vi, beforeEach, type Mock } from "vitest";
import type { RuntimeCreateConfig } from "@fennec/core";

// Mock child_process before importing the module
vi.mock("node:child_process", () => ({
  spawn: vi.fn(),
}));

import { spawn } from "node:child_process";
import { EventEmitter } from "node:events";
import { create, manifest } from "../index.js";
import type { SshRuntime } from "../index.js";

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
    workspacePath: "/home/user/project",
    launchCommand: "node",
    args: ["app.js"],
    environment: { NODE_ENV: "production" },
    ...overrides,
  };
}

describe("SshRuntime", () => {
  let runtime: SshRuntime;
  let mockProc: MockProc;

  beforeEach(() => {
    vi.clearAllMocks();
    mockProc = createMockProc();
    (spawn as Mock).mockReturnValue(mockProc);
    runtime = create({ host: "dev.example.com" });
  });

  // ---- create() ----

  describe("create()", () => {
    it("spawns ssh with correct arguments", async () => {
      const config = makeConfig();
      const handle = await runtime.create(config);

      expect(spawn).toHaveBeenCalledWith(
        "ssh",
        expect.arrayContaining([
          "-tt",
          expect.stringContaining("@dev.example.com"),
          expect.stringContaining("cd /home/user/project && "),
        ]),
        { stdio: ["pipe", "pipe", "pipe"] },
      );
      expect(handle.id).toBe(config.sessionId);
      expect(handle.runtimeName).toBe("ssh");
      expect(handle.data.pid).toBe(12345);
    });

    it("uses custom user", async () => {
      runtime = create({ host: "server.com", user: "deploy" });
      const config = makeConfig();
      await runtime.create(config);

      const args = (spawn as Mock).mock.calls[0]![1] as string[];
      expect(args).toContain("deploy@server.com");
    });

    it("uses custom port", async () => {
      runtime = create({ host: "server.com", port: 2222 });
      const config = makeConfig();
      await runtime.create(config);

      const args = (spawn as Mock).mock.calls[0]![1] as string[];
      const portIdx = args.indexOf("-p");
      expect(portIdx).toBeGreaterThan(0);
      expect(args[portIdx + 1]).toBe("2222");
    });

    it("does not include -p flag for default port 22", async () => {
      runtime = create({ host: "server.com" });
      const config = makeConfig();
      await runtime.create(config);

      const args = (spawn as Mock).mock.calls[0]![1] as string[];
      expect(args).not.toContain("-p");
    });

    it("includes identity file when specified", async () => {
      runtime = create({ host: "server.com", identityFile: "/home/user/.ssh/id_rsa" });
      const config = makeConfig();
      await runtime.create(config);

      const args = (spawn as Mock).mock.calls[0]![1] as string[];
      const iIdx = args.indexOf("-i");
      expect(iIdx).toBeGreaterThan(0);
      expect(args[iIdx + 1]).toBe("/home/user/.ssh/id_rsa");
    });

    it("uses custom ssh binary", async () => {
      runtime = create({ host: "server.com", sshBin: "/usr/local/bin/ssh" });
      const config = makeConfig();
      await runtime.create(config);

      expect(spawn).toHaveBeenCalledWith(
        "/usr/local/bin/ssh",
        expect.any(Array),
        expect.any(Object),
      );
    });

    it("builds remote command with environment variables", async () => {
      const config = makeConfig({
        environment: { FOO: "bar", BAZ: "qux" },
      });
      await runtime.create(config);

      const args = (spawn as Mock).mock.calls[0]![1] as string[];
      const remoteCmd = args[args.length - 1]!;
      expect(remoteCmd).toContain("FOO=bar");
      expect(remoteCmd).toContain("BAZ=qux");
      expect(remoteCmd).toContain("cd /home/user/project &&");
      expect(remoteCmd).toContain("node app.js");
    });

    it("builds remote command without args when empty", async () => {
      const config = makeConfig({ args: [] });
      await runtime.create(config);

      const args = (spawn as Mock).mock.calls[0]![1] as string[];
      const remoteCmd = args[args.length - 1]!;
      expect(remoteCmd).toMatch(/node$/);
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
    it("sends SIGTERM to the SSH process", async () => {
      const config = makeConfig();
      const handle = await runtime.create(config);

      mockProc.kill.mockImplementation(() => {
        process.nextTick(() => mockProc.emit("exit", 0));
      });

      await runtime.destroy(handle);

      expect(mockProc.kill).toHaveBeenCalledWith("SIGTERM");
    });

    it("is a no-op for unknown handle", async () => {
      await runtime.destroy({ id: "nonexistent", runtimeName: "ssh", data: {} });
      // Should not throw
    });

    it("cleans up already-exited process without killing", async () => {
      const config = makeConfig();
      const handle = await runtime.create(config);

      mockProc.emit("exit", 0);

      await runtime.destroy(handle);
      expect(mockProc.kill).not.toHaveBeenCalled();
      expect(await runtime.isAlive(handle)).toBe(false);
    });

    it("sends SIGKILL after grace period if SIGTERM is ignored", async () => {
      runtime = create({ host: "server.com", killGracePeriod: 50 });
      mockProc = createMockProc();
      (spawn as Mock).mockReturnValue(mockProc);

      const config = makeConfig();
      const handle = await runtime.create(config);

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
    it("writes to SSH process stdin", async () => {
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
        runtime.sendMessage({ id: "nope", runtimeName: "ssh", data: {} }, "hi"),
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
        await runtime.isAlive({ id: "unknown", runtimeName: "ssh", data: {} }),
      ).toBe(false);
    });
  });

  // ---- getOutput() ----

  describe("getOutput()", () => {
    it("captures stdout content via ring buffer", async () => {
      const config = makeConfig();
      const handle = await runtime.create(config);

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
      runtime = create({ host: "server.com", maxOutputLines: 3 });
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
        runtime.getOutput({ id: "nope", runtimeName: "ssh", data: {} }),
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
        { id: "ghost", runtimeName: "ssh", data: {} },
        () => {},
      );
      expect(typeof unsub).toBe("function");
      unsub();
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

      mockProc.emit("error", new Error("ssh connection refused"));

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
        { id: "phantom", runtimeName: "ssh", data: {} },
        () => {},
      );
      expect(typeof unsub).toBe("function");
      unsub();
    });
  });

  // ---- activeCount ----

  describe("activeCount", () => {
    it("tracks number of active processes", async () => {
      expect(runtime.activeCount).toBe(0);

      const handle1 = await runtime.create(makeConfig({ sessionId: "s1" }));
      expect(runtime.activeCount).toBe(1);

      const handle2 = await runtime.create(makeConfig({ sessionId: "s2" }));
      expect(runtime.activeCount).toBe(2);

      mockProc.emit("exit", 0);
      await runtime.destroy(handle2);
      expect(runtime.activeCount).toBe(1);

      await runtime.destroy(handle1);
    });
  });

  // ---- Plugin module shape ----

  describe("plugin module", () => {
    it("exports correct manifest", () => {
      expect(manifest).toEqual({
        name: "ssh",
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
      const plugin = create({ host: "test.com" });
      expect(plugin.name).toBe("ssh");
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
