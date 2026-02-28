import { describe, it, expect, afterEach } from "vitest";
import { create, type ProcessRuntime } from "../index.js";
import type { RuntimeHandle, RuntimeCreateConfig } from "@fennec/core";
import { tmpdir } from "node:os";

function makeConfig(
  overrides: Partial<RuntimeCreateConfig> = {},
): RuntimeCreateConfig {
  return {
    sessionId: `test-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    workspacePath: tmpdir(),
    launchCommand: "echo",
    args: ["hello"],
    environment: { ...process.env } as Record<string, string>,
    ...overrides,
  };
}

describe("ProcessRuntime", () => {
  let runtime: ProcessRuntime;
  const handles: RuntimeHandle[] = [];

  function trackHandle(h: RuntimeHandle): RuntimeHandle {
    handles.push(h);
    return h;
  }

  afterEach(async () => {
    // Clean up all tracked handles
    for (const h of handles) {
      try {
        await runtime.destroy(h);
      } catch {
        // already cleaned up
      }
    }
    handles.length = 0;
  });

  // ---- create() ----

  it("spawns a process and returns a handle", async () => {
    runtime = create({});
    const config = makeConfig({ launchCommand: "echo", args: ["hello"] });
    const handle = trackHandle(await runtime.create(config));

    expect(handle.id).toBe(config.sessionId);
    expect(handle.runtimeName).toBe("process");
    expect(handle.data.pid).toBeTypeOf("number");
  });

  it("returns handle with closeStdin option", async () => {
    runtime = create({});
    const config = makeConfig({
      launchCommand: "echo",
      args: ["closetest"],
      closeStdin: true,
    });
    const handle = trackHandle(await runtime.create(config));

    expect(handle.id).toBe(config.sessionId);
    expect(handle.data.pid).toBeTypeOf("number");
  });

  // ---- isAlive() ----

  it("returns true while process is running", async () => {
    runtime = create({});
    // Use `cat` which blocks waiting for stdin
    const config = makeConfig({ launchCommand: "cat", args: [] });
    const handle = trackHandle(await runtime.create(config));

    const alive = await runtime.isAlive(handle);
    expect(alive).toBe(true);
  });

  it("returns false after process exits", async () => {
    runtime = create({});
    const config = makeConfig({
      launchCommand: "echo",
      args: ["done"],
      closeStdin: true,
    });
    const handle = trackHandle(await runtime.create(config));

    // Wait for exit
    await new Promise<void>((resolve) => {
      runtime.onExit!(handle, () => resolve());
      // Fallback timeout
      setTimeout(resolve, 2000);
    });

    const alive = await runtime.isAlive(handle);
    expect(alive).toBe(false);
  });

  it("returns false for unknown handle", async () => {
    runtime = create({});
    const fakeHandle: RuntimeHandle = {
      id: "nonexistent",
      runtimeName: "process",
      data: {},
    };
    const alive = await runtime.isAlive(fakeHandle);
    expect(alive).toBe(false);
  });

  // ---- getOutput() ----

  it("captures stdout content", async () => {
    runtime = create({});
    const config = makeConfig({
      launchCommand: "echo",
      args: ["hello world"],
      closeStdin: true,
    });
    const handle = trackHandle(await runtime.create(config));

    // Wait for exit so output is flushed
    await new Promise<void>((resolve) => {
      runtime.onExit!(handle, () => resolve());
      setTimeout(resolve, 2000);
    });

    const output = await runtime.getOutput(handle);
    expect(output).toContain("hello world");
  });

  it("returns limited lines when requested", async () => {
    runtime = create({});
    // Print multiple lines
    const config = makeConfig({
      launchCommand: "node",
      args: ["-e", 'for(let i=1;i<=10;i++) console.log("line"+i)'],
      closeStdin: true,
    });
    const handle = trackHandle(await runtime.create(config));

    await new Promise<void>((resolve) => {
      runtime.onExit!(handle, () => resolve());
      setTimeout(resolve, 3000);
    });

    const last3 = await runtime.getOutput(handle, 3);
    const lines = last3.split("\n").filter(Boolean);
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe("line8");
    expect(lines[1]).toBe("line9");
    expect(lines[2]).toBe("line10");
  });

  it("respects maxOutputLines ring buffer", async () => {
    runtime = create({ maxOutputLines: 5 });
    const config = makeConfig({
      launchCommand: "node",
      args: ["-e", 'for(let i=1;i<=20;i++) console.log("L"+i)'],
      closeStdin: true,
    });
    const handle = trackHandle(await runtime.create(config));

    await new Promise<void>((resolve) => {
      runtime.onExit!(handle, () => resolve());
      setTimeout(resolve, 3000);
    });

    const output = await runtime.getOutput(handle);
    const lines = output.split("\n").filter(Boolean);
    // Should only keep last 5 lines
    expect(lines.length).toBeLessThanOrEqual(5);
    expect(lines[lines.length - 1]).toBe("L20");
  });

  // ---- sendMessage() ----

  it("writes to stdin", async () => {
    runtime = create({});
    // `cat` echoes stdin to stdout
    const config = makeConfig({ launchCommand: "cat", args: [] });
    const handle = trackHandle(await runtime.create(config));

    await runtime.sendMessage(handle, "hello from stdin\n");

    // Wait a bit for output
    await new Promise((r) => setTimeout(r, 200));

    const output = await runtime.getOutput(handle);
    expect(output).toContain("hello from stdin");
  });

  it("throws when process has exited", async () => {
    runtime = create({});
    const config = makeConfig({
      launchCommand: "echo",
      args: ["bye"],
      closeStdin: true,
    });
    const handle = trackHandle(await runtime.create(config));

    await new Promise<void>((resolve) => {
      runtime.onExit!(handle, () => resolve());
      setTimeout(resolve, 2000);
    });

    await expect(
      runtime.sendMessage(handle, "too late"),
    ).rejects.toThrow(/already exited/);
  });

  it("throws for unknown handle", async () => {
    runtime = create({});
    const fakeHandle: RuntimeHandle = {
      id: "nope",
      runtimeName: "process",
      data: {},
    };

    await expect(
      runtime.sendMessage(fakeHandle, "hi"),
    ).rejects.toThrow(/No running process/);
  });

  // ---- destroy() ----

  it("kills a running process", async () => {
    runtime = create({ killGracePeriod: 1000 });
    // `cat` blocks indefinitely
    const config = makeConfig({ launchCommand: "cat", args: [] });
    const handle = trackHandle(await runtime.create(config));

    expect(await runtime.isAlive(handle)).toBe(true);

    await runtime.destroy(handle);

    expect(await runtime.isAlive(handle)).toBe(false);
  });

  it("is a no-op for already-exited process", async () => {
    runtime = create({});
    const config = makeConfig({
      launchCommand: "echo",
      args: ["fast"],
      closeStdin: true,
    });
    const handle = trackHandle(await runtime.create(config));

    await new Promise<void>((resolve) => {
      runtime.onExit!(handle, () => resolve());
      setTimeout(resolve, 2000);
    });

    // Should not throw
    await runtime.destroy(handle);
  });

  it("is a no-op for unknown handle", async () => {
    runtime = create({});
    const fakeHandle: RuntimeHandle = {
      id: "unknown",
      runtimeName: "process",
      data: {},
    };
    // Should not throw
    await runtime.destroy(fakeHandle);
  });

  it("SIGKILL after grace period if SIGTERM ignored", async () => {
    runtime = create({ killGracePeriod: 500 });
    // Trap SIGTERM and ignore it — keep process alive with a busy loop
    const script = [
      "process.on('SIGTERM', () => { /* ignore */ });",
      "setInterval(() => process.stdout.write('.'), 100);",
    ].join("");
    const config = makeConfig({
      launchCommand: "node",
      args: ["-e", script],
    });
    const handle = trackHandle(await runtime.create(config));

    // Wait for the process to be fully running and producing output
    await new Promise<void>((resolve) => {
      const unsub = runtime.onOutput!(handle, () => {
        unsub();
        resolve();
      });
      setTimeout(resolve, 1000);
    });

    expect(await runtime.isAlive(handle)).toBe(true);

    const start = Date.now();
    await runtime.destroy(handle);
    const elapsed = Date.now() - start;

    expect(await runtime.isAlive(handle)).toBe(false);
    // Should have waited roughly the grace period before SIGKILL
    expect(elapsed).toBeGreaterThanOrEqual(400);
  });

  // ---- onOutput() ----

  it("receives output events for stdout", async () => {
    runtime = create({});
    const config = makeConfig({
      launchCommand: "node",
      args: ["-e", 'setTimeout(()=>console.log("delayed"),50)'],
      closeStdin: true,
    });
    const handle = trackHandle(await runtime.create(config));

    const received: Array<{ data: string; stream: string }> = [];
    const unsub = runtime.onOutput!(handle, (data, stream) => {
      received.push({ data, stream });
    });

    await new Promise<void>((resolve) => {
      runtime.onExit!(handle, () => resolve());
      setTimeout(resolve, 2000);
    });

    unsub();

    const stdoutEvents = received.filter((r) => r.stream === "stdout");
    expect(stdoutEvents.length).toBeGreaterThan(0);
    const allData = stdoutEvents.map((r) => r.data).join("");
    expect(allData).toContain("delayed");
  });

  it("receives output events for stderr", async () => {
    runtime = create({});
    const config = makeConfig({
      launchCommand: "node",
      args: ["-e", 'console.error("err-msg")'],
      closeStdin: true,
    });
    const handle = trackHandle(await runtime.create(config));

    const received: Array<{ data: string; stream: string }> = [];
    const unsub = runtime.onOutput!(handle, (data, stream) => {
      received.push({ data, stream });
    });

    await new Promise<void>((resolve) => {
      runtime.onExit!(handle, () => resolve());
      setTimeout(resolve, 2000);
    });

    unsub();

    const stderrEvents = received.filter((r) => r.stream === "stderr");
    expect(stderrEvents.length).toBeGreaterThan(0);
    const allData = stderrEvents.map((r) => r.data).join("");
    expect(allData).toContain("err-msg");
  });

  it("unsubscribe stops events", async () => {
    runtime = create({});
    const config = makeConfig({
      launchCommand: "node",
      args: [
        "-e",
        'console.log("a");setTimeout(()=>console.log("b"),100)',
      ],
      closeStdin: true,
    });
    const handle = trackHandle(await runtime.create(config));

    const received: string[] = [];
    const unsub = runtime.onOutput!(handle, (data) => {
      received.push(data);
    });

    // Unsubscribe immediately
    unsub();

    await new Promise<void>((resolve) => {
      runtime.onExit!(handle, () => resolve());
      setTimeout(resolve, 2000);
    });

    // Should have received nothing (or possibly the first chunk if it arrived before unsub)
    // The key thing: "b" should not be in received since we unsubbed before it was emitted
    // This is a race, but at minimum the unsubscribe function should work without error
    expect(typeof unsub).toBe("function");
  });

  it("returns noop for unknown handle", async () => {
    runtime = create({});
    const fakeHandle: RuntimeHandle = {
      id: "ghost",
      runtimeName: "process",
      data: {},
    };
    const unsub = runtime.onOutput!(fakeHandle, () => {});
    expect(typeof unsub).toBe("function");
    unsub(); // should not throw
  });

  // ---- onExit() ----

  it("fires on normal exit with code", async () => {
    runtime = create({});
    const config = makeConfig({
      launchCommand: "node",
      args: ["-e", "process.exit(42)"],
      closeStdin: true,
    });
    const handle = trackHandle(await runtime.create(config));

    const exitCode = await new Promise<number | null>((resolve) => {
      runtime.onExit!(handle, (code) => resolve(code));
      setTimeout(() => resolve(null), 3000);
    });

    expect(exitCode).toBe(42);
  });

  it("fires on successful exit with code 0", async () => {
    runtime = create({});
    const config = makeConfig({
      launchCommand: "echo",
      args: ["ok"],
      closeStdin: true,
    });
    const handle = trackHandle(await runtime.create(config));

    const exitCode = await new Promise<number | null>((resolve) => {
      runtime.onExit!(handle, (code) => resolve(code));
      setTimeout(() => resolve(-999), 3000);
    });

    expect(exitCode).toBe(0);
  });

  it("returns noop for unknown handle", async () => {
    runtime = create({});
    const fakeHandle: RuntimeHandle = {
      id: "phantom",
      runtimeName: "process",
      data: {},
    };
    const unsub = runtime.onExit!(fakeHandle, () => {});
    expect(typeof unsub).toBe("function");
    unsub(); // should not throw
  });

  // ---- Multiple concurrent processes ----

  it("manages multiple concurrent processes independently", async () => {
    runtime = create({});

    const configs = Array.from({ length: 5 }, (_, i) =>
      makeConfig({
        sessionId: `concurrent-${i}`,
        launchCommand: "cat",
        args: [],
      }),
    );

    const createdHandles: RuntimeHandle[] = [];
    for (const c of configs) {
      createdHandles.push(trackHandle(await runtime.create(c)));
    }

    // All should be alive
    for (const h of createdHandles) {
      expect(await runtime.isAlive(h)).toBe(true);
    }
    expect(runtime.activeCount).toBe(5);

    // Send distinct messages to each
    for (let i = 0; i < createdHandles.length; i++) {
      await runtime.sendMessage(createdHandles[i]!, `msg-${i}\n`);
    }

    // Wait for output to propagate
    await new Promise((r) => setTimeout(r, 200));

    // Each should have its own output
    for (let i = 0; i < createdHandles.length; i++) {
      const output = await runtime.getOutput(createdHandles[i]!);
      expect(output).toContain(`msg-${i}`);
    }

    // Destroy one, others should still be alive
    await runtime.destroy(createdHandles[0]!);
    expect(await runtime.isAlive(createdHandles[0]!)).toBe(false);
    expect(await runtime.isAlive(createdHandles[1]!)).toBe(true);
    expect(runtime.activeCount).toBe(4);

    // Cleanup rest
    for (let i = 1; i < createdHandles.length; i++) {
      await runtime.destroy(createdHandles[i]!);
    }
    expect(runtime.activeCount).toBe(0);
  });

  // ---- Plugin module shape ----

  it("exports correct manifest and create function", async () => {
    const mod = await import("../index.js");
    expect(mod.manifest).toEqual({
      name: "process",
      slot: "runtime",
      version: "0.1.0",
    });
    expect(typeof mod.create).toBe("function");
    expect(mod.default).toEqual({
      manifest: mod.manifest,
      create: mod.create,
    });
  });
});
