import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { EventEmitter } from "node:events";
import type { ExecutionRequest } from "@fennec/types";

// ─── Mock child_process.spawn ────────────────────────────────────────────

interface MockProcess extends EventEmitter {
  stdout: EventEmitter;
  stderr: EventEmitter;
  stdin: { write: ReturnType<typeof vi.fn>; end: ReturnType<typeof vi.fn> };
  pid: number;
  killed: boolean;
  kill: ReturnType<typeof vi.fn>;
  _triggerClose: (code: number) => void;
  _triggerError: (err: Error) => void;
}

function createMockProcess(): MockProcess {
  const proc = new EventEmitter() as MockProcess;

  const stdoutEmitter = new EventEmitter();
  const stderrEmitter = new EventEmitter();

  Object.defineProperty(proc, "stdout", {
    value: stdoutEmitter,
    writable: true,
  });
  Object.defineProperty(proc, "stderr", {
    value: stderrEmitter,
    writable: true,
  });
  Object.defineProperty(proc, "stdin", {
    value: { write: vi.fn(), end: vi.fn() },
    writable: true,
  });
  Object.defineProperty(proc, "pid", { value: 12345, writable: true });
  Object.defineProperty(proc, "killed", { value: false, writable: true });
  Object.defineProperty(proc, "kill", {
    value: vi.fn(
      function (this: MockProcess, signal?: string) {
        if (signal === "SIGKILL") this.killed = true;
        return true;
      }.bind(proc),
    ),
    writable: true,
  });

  proc._triggerClose = (code: number) => {
    proc.emit("close", code);
  };

  proc._triggerError = (err: Error) => {
    proc.emit("error", err);
  };

  return proc;
}

let mockProcess: ReturnType<typeof createMockProcess>;

vi.mock("node:child_process", () => ({
  spawn: vi.fn(() => mockProcess),
}));

// Mock result-delivery
vi.mock("../lib/result-delivery", () => ({
  deliverEvent: vi.fn().mockResolvedValue(undefined),
  clearBuffer: vi.fn(),
}));

// ─── Import after mocks ─────────────────────────────────────────────────

import { ProcessManager, resetProcessManager } from "../lib/process-manager";
import { deliverEvent, clearBuffer } from "../lib/result-delivery";
import { spawn as cpSpawn } from "node:child_process";

// ─── Helpers ─────────────────────────────────────────────────────────────

function makeRequest(overrides?: Partial<ExecutionRequest>): ExecutionRequest {
  return {
    requestId: "req-001",
    threadId: "thread-001",
    turnId: "turn-001",
    taskId: null,
    workspaceId: "ws-001",
    sandboxId: "sandbox-001",
    sessionId: null,
    model: "sonnet",
    systemPrompt: "You are a helpful assistant.",
    userMessage: "Hello, world!",
    permissionMode: "allowAll",
    mcpConfig: null,
    envVars: {},
    resumeSession: false,
    ...overrides,
  };
}

// ─── Tests ──────────────────────────────────────────────────────────────

describe("ProcessManager", () => {
  let pm: ProcessManager;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("API_CALLBACK_URL", "http://localhost:8889/api/daemon-event");
    vi.stubEnv("DAEMON_SECRET", "test-token");
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    mockProcess = createMockProcess();
    resetProcessManager();
    pm = new ProcessManager({ maxSessions: 5, idleTimeoutMs: 1000 });
  });

  afterEach(() => {
    pm.stopCleanupScheduler();
    vi.restoreAllMocks();
  });

  // ─── T1: Session Registry ───────────────────────────────────────────

  describe("session registry", () => {
    it("registers a session and increments activeSessions", () => {
      const request = makeRequest();
      pm.registerSession(request);

      expect(pm.getActiveSessions()).toBe(1);
      expect(pm.hasSession("req-001")).toBe(true);
    });

    it("rejects duplicate registrations", () => {
      const request = makeRequest();
      expect(pm.registerSession(request)).toBe(true);
      expect(pm.registerSession(request)).toBe(false);
      expect(pm.getActiveSessions()).toBe(1);
    });

    it("reports correct capacity", () => {
      expect(pm.hasCapacity()).toBe(true);

      for (let i = 0; i < 5; i++) {
        pm.registerSession(makeRequest({ requestId: `req-${i}` }));
      }

      expect(pm.hasCapacity()).toBe(false);
    });

    it("getSession returns the session or undefined", () => {
      pm.registerSession(makeRequest());
      const session = pm.getSession("req-001");

      expect(session).toBeDefined();
      expect(session?.requestId).toBe("req-001");
      expect(session?.status).toBe("running");

      expect(pm.getSession("nonexistent")).toBeUndefined();
    });
  });

  // ─── T2: Process Spawning ───────────────────────────────────────────

  describe("spawn()", () => {
    it("spawns Claude CLI and returns sessionId", async () => {
      const request = makeRequest();
      pm.registerSession(request);
      const sessionId = await pm.spawn(request);

      expect(sessionId).toBe("req-001"); // sessionId defaults to requestId when sessionId is null
      expect(cpSpawn).toHaveBeenCalledWith(
        "claude",
        [
          "--output-format",
          "stream-json",
          "--model",
          "sonnet",
          "--system-prompt",
          "You are a helpful assistant.",
        ],
        expect.objectContaining({
          stdio: ["pipe", "pipe", "pipe"],
        }),
      );
    });

    it("passes --resume flag when resumeSession is true", async () => {
      const request = makeRequest({
        resumeSession: true,
        sessionId: "session-abc",
      });
      pm.registerSession(request);
      await pm.spawn(request);

      expect(cpSpawn).toHaveBeenCalledWith(
        "claude",
        expect.arrayContaining(["--resume", "session-abc"]),
        expect.any(Object),
      );
    });

    it("writes userMessage to stdin and closes it", async () => {
      const request = makeRequest({ userMessage: "test message" });
      pm.registerSession(request);
      await pm.spawn(request);

      expect(mockProcess.stdin!.write).toHaveBeenCalledWith("test message");
      expect(mockProcess.stdin!.end).toHaveBeenCalled();
    });

    it("delivers turn_started event after spawn", async () => {
      const request = makeRequest();
      pm.registerSession(request);
      await pm.spawn(request);

      // Wait for async event delivery
      await vi.waitFor(() => {
        expect(deliverEvent).toHaveBeenCalledWith(
          expect.any(String),
          expect.any(String),
          expect.objectContaining({
            type: "turn_started",
            requestId: "req-001",
            processId: 12345,
          }),
          expect.objectContaining({ threadId: "thread-001" }),
        );
      });
    });

    it("sets environment variables from request", async () => {
      const request = makeRequest({
        envVars: { CUSTOM_VAR: "value" },
      });
      pm.registerSession(request);
      await pm.spawn(request);

      const spawnCall = vi.mocked(cpSpawn).mock.calls[0];
      const env = spawnCall?.[2]?.env as Record<string, string>;
      expect(env.CUSTOM_VAR).toBe("value");
      expect(env.ANTHROPIC_API_KEY).toBe("test-key");
      expect(env.SANDBOX_EXEC_ENDPOINT).toBe("sandbox-001");
    });

    it("throws if session is not pre-registered", async () => {
      const request = makeRequest();
      await expect(pm.spawn(request)).rejects.toThrow("Session not registered");
    });
  });

  // ─── T3: Stdout Streaming ──────────────────────────────────────────

  describe("stdout streaming", () => {
    it("parses JSON lines and delivers events", async () => {
      const request = makeRequest();
      pm.registerSession(request);
      await pm.spawn(request);

      // Simulate Claude CLI sending a text event
      const event = JSON.stringify({
        type: "assistant",
        content: "Hello from Claude",
      });
      mockProcess.stdout.emit("data", Buffer.from(event + "\n"));

      await vi.waitFor(() => {
        expect(deliverEvent).toHaveBeenCalledWith(
          expect.any(String),
          expect.any(String),
          expect.objectContaining({
            type: "text_delta",
            requestId: "req-001",
            content: "Hello from Claude",
            role: "assistant",
          }),
          expect.objectContaining({ threadId: "thread-001" }),
        );
      });
    });

    it("parses tool_use events", async () => {
      const request = makeRequest();
      pm.registerSession(request);
      await pm.spawn(request);

      const event = JSON.stringify({
        type: "tool_use",
        name: "read_file",
        input: { path: "/foo.ts" },
        id: "tool-123",
      });
      mockProcess.stdout.emit("data", Buffer.from(event + "\n"));

      await vi.waitFor(() => {
        expect(deliverEvent).toHaveBeenCalledWith(
          expect.any(String),
          expect.any(String),
          expect.objectContaining({
            type: "tool_use",
            requestId: "req-001",
            toolName: "read_file",
            toolUseId: "tool-123",
          }),
          expect.objectContaining({ threadId: "thread-001" }),
        );
      });
    });

    it("updates lastActivity on each event", async () => {
      const request = makeRequest();
      pm.registerSession(request);
      await pm.spawn(request);

      const sessionBefore = pm.getSession("req-001");
      const activityBefore = sessionBefore!.lastActivity.getTime();

      // Small delay to ensure timestamp changes
      await new Promise((r) => setTimeout(r, 10));

      const event = JSON.stringify({ type: "assistant", content: "hello" });
      mockProcess.stdout.emit("data", Buffer.from(event + "\n"));

      const sessionAfter = pm.getSession("req-001");
      expect(sessionAfter!.lastActivity.getTime()).toBeGreaterThanOrEqual(
        activityBefore,
      );
    });

    it("handles partial line buffering", async () => {
      const request = makeRequest();
      pm.registerSession(request);
      await pm.spawn(request);

      // Send data in two chunks
      const event = JSON.stringify({ type: "assistant", content: "buffered" });
      const half = Math.floor(event.length / 2);

      mockProcess.stdout.emit("data", Buffer.from(event.slice(0, half)));
      mockProcess.stdout.emit("data", Buffer.from(event.slice(half) + "\n"));

      await vi.waitFor(() => {
        expect(deliverEvent).toHaveBeenCalledWith(
          expect.any(String),
          expect.any(String),
          expect.objectContaining({
            type: "text_delta",
            content: "buffered",
          }),
          expect.objectContaining({ threadId: "thread-001" }),
        );
      });
    });
  });

  // ─── T4: Process Exit ──────────────────────────────────────────────

  describe("process exit handling", () => {
    it("delivers turn_complete on exit code 0", async () => {
      const request = makeRequest();
      pm.registerSession(request);
      await pm.spawn(request);

      mockProcess._triggerClose(0);

      await vi.waitFor(() => {
        expect(deliverEvent).toHaveBeenCalledWith(
          expect.any(String),
          expect.any(String),
          expect.objectContaining({
            type: "turn_complete",
            requestId: "req-001",
            isError: false,
          }),
          expect.objectContaining({ threadId: "thread-001" }),
        );
      });
    });

    it("delivers error event on non-zero exit code", async () => {
      const request = makeRequest();
      pm.registerSession(request);
      await pm.spawn(request);

      mockProcess._triggerClose(1);

      await vi.waitFor(() => {
        expect(deliverEvent).toHaveBeenCalledWith(
          expect.any(String),
          expect.any(String),
          expect.objectContaining({
            type: "error",
            requestId: "req-001",
            errorMessage: "Agent process exited with code 1",
          }),
          expect.objectContaining({ threadId: "thread-001" }),
        );
      });
    });

    it("sets session status to complete on exit code 0", async () => {
      const request = makeRequest();
      pm.registerSession(request);
      await pm.spawn(request);

      mockProcess._triggerClose(0);

      const session = pm.getSession("req-001");
      expect(session?.status).toBe("complete");
    });

    it("sets session status to failed on non-zero exit", async () => {
      const request = makeRequest();
      pm.registerSession(request);
      await pm.spawn(request);

      mockProcess._triggerClose(1);

      const session = pm.getSession("req-001");
      expect(session?.status).toBe("failed");
    });

    it("removes session after grace period", async () => {
      vi.useFakeTimers();
      const request = makeRequest();
      pm.registerSession(request);
      await pm.spawn(request);

      mockProcess._triggerClose(0);

      // Session still present during grace period
      expect(pm.hasSession("req-001")).toBe(true);

      // Advance past the 30s grace period
      vi.advanceTimersByTime(31_000);

      expect(pm.hasSession("req-001")).toBe(false);
      expect(clearBuffer).toHaveBeenCalledWith("req-001");

      vi.useRealTimers();
    });

    it("delivers error event on process spawn error", async () => {
      const request = makeRequest();
      pm.registerSession(request);
      await pm.spawn(request);

      mockProcess._triggerError(new Error("ENOENT"));

      await vi.waitFor(() => {
        expect(deliverEvent).toHaveBeenCalledWith(
          expect.any(String),
          expect.any(String),
          expect.objectContaining({
            type: "error",
            errorCode: "AGENT_SPAWN_FAILED",
            errorMessage: "ENOENT",
          }),
          expect.objectContaining({ threadId: "thread-001" }),
        );
      });

      // Session should be removed on spawn error (no grace period)
      expect(pm.hasSession("req-001")).toBe(false);
    });
  });

  // ─── T5: Idle Timeout and Cleanup ──────────────────────────────────

  describe("idle timeout and cleanup", () => {
    it("kills sessions exceeding idle timeout", async () => {
      vi.useFakeTimers();
      pm = new ProcessManager({ maxSessions: 5, idleTimeoutMs: 1000 });

      const request = makeRequest();
      pm.registerSession(request);
      await pm.spawn(request);

      pm.startCleanupScheduler();

      // Advance time past idle timeout + cleanup interval
      vi.advanceTimersByTime(61_000);

      expect(mockProcess.kill).toHaveBeenCalledWith("SIGTERM");

      pm.stopCleanupScheduler();
      vi.useRealTimers();
    });

    it("killSession sends SIGTERM then SIGKILL", async () => {
      vi.useFakeTimers();
      const request = makeRequest();
      pm.registerSession(request);
      await pm.spawn(request);

      pm.killSession("req-001", "test kill");

      expect(mockProcess.kill).toHaveBeenCalledWith("SIGTERM");

      // Advance past SIGKILL delay
      vi.advanceTimersByTime(6_000);

      expect(mockProcess.kill).toHaveBeenCalledWith("SIGKILL");

      vi.useRealTimers();
    });

    it("killSession delivers error event", async () => {
      const request = makeRequest();
      pm.registerSession(request);
      await pm.spawn(request);

      pm.killSession("req-001", "test reason");

      await vi.waitFor(() => {
        expect(deliverEvent).toHaveBeenCalledWith(
          expect.any(String),
          expect.any(String),
          expect.objectContaining({
            type: "error",
            requestId: "req-001",
            errorMessage: "Session killed: test reason",
          }),
          expect.objectContaining({ threadId: "thread-001" }),
        );
      });
    });
  });

  // ─── T6: Drain and Shutdown ────────────────────────────────────────

  describe("drainAndShutdown()", () => {
    it("sets draining flag", async () => {
      expect(pm.isDraining()).toBe(false);

      const drainPromise = pm.drainAndShutdown();

      expect(pm.isDraining()).toBe(true);

      await drainPromise;
    });

    it("resolves when no active sessions", async () => {
      await pm.drainAndShutdown();
      // Should resolve immediately
    });

    it("waits for running sessions to complete", async () => {
      const request = makeRequest();
      pm.registerSession(request);
      await pm.spawn(request);

      let drained = false;
      const drainPromise = pm.drainAndShutdown().then(() => {
        drained = true;
      });

      // Should have sent SIGTERM
      expect(mockProcess.kill).toHaveBeenCalledWith("SIGTERM");

      // Simulate process exit
      mockProcess._triggerClose(0);

      await drainPromise;
      expect(drained).toBe(true);
    });

    it("resolves after drain timeout even with running sessions", async () => {
      vi.useFakeTimers();
      const request = makeRequest();
      pm.registerSession(request);
      await pm.spawn(request);

      const drainPromise = pm.drainAndShutdown();

      // Advance past drain timeout (30s)
      vi.advanceTimersByTime(31_000);

      await drainPromise;

      // Should have force killed
      expect(mockProcess.kill).toHaveBeenCalledWith("SIGKILL");

      vi.useRealTimers();
    });
  });
});
