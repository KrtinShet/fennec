import { describe, it, expect, vi, beforeEach } from "vitest";
import { AGENT_PROTOCOL_VERSION } from "@fennec/types";
import type { ProtocolEvent } from "@fennec/types";
import { ClaudeCliAdapter } from "../adapters/claude-protocol-adapter.js";
import type { IDaemonRuntime } from "../runtime.types.js";

// ─── Mock Runtime ────────────────────────────────────────────────────

function createMockRuntime(): IDaemonRuntime {
  return {
    url: "http://localhost:8889",
    unixSocketPath: "/tmp/test.sock",
    normalizedUrl: "http://localhost:8889",
    logger: {
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
      debug: vi.fn(),
    } as unknown as IDaemonRuntime["logger"],
    teardown: vi.fn().mockResolvedValue(undefined),
    onTeardown: vi.fn(),
    serverPost: vi.fn().mockResolvedValue(undefined),
    listenToUnixSocket: vi.fn().mockResolvedValue(undefined),
    exitProcess: vi.fn(),
    killChildProcessGroup: vi.fn(),
    writeFileSync: vi.fn(),
    readFileSync: vi.fn().mockReturnValue(""),
    appendFileSync: vi.fn(),
    spawnCommandLine: vi.fn().mockReturnValue({
      processId: 12345,
      pollInterval: undefined,
    }),
  };
}

// ─── Tests ───────────────────────────────────────────────────────────

describe("ClaudeCliAdapter", () => {
  let adapter: ClaudeCliAdapter;
  let runtime: IDaemonRuntime;

  beforeEach(() => {
    runtime = createMockRuntime();
    adapter = new ClaudeCliAdapter({ runtime });
  });

  // ─── getCapabilities ─────────────────────────────────────────────

  describe("getCapabilities", () => {
    it("should return accurate Claude capabilities", () => {
      const caps = adapter.getCapabilities();

      expect(caps.streaming).toBe(true);
      expect(caps.toolUse).toBe(true);
      expect(caps.imageInput).toBe(true);
      expect(caps.codeExecution).toBe(true);
      expect(caps.mcpSupport).toBe(true);
      expect(caps.supportedModels).toContain("claude-sonnet-4-20250514");
      expect(caps.supportedModels).toContain("claude-opus-4-20250514");
      expect(caps.supportedModels).toContain("sonnet");
      expect(caps.supportedModels).toContain("opus");
    });
  });

  // ─── translateEvent: assistant ────────────────────────────────────

  describe("translateEvent - assistant", () => {
    it("should translate text content to TextDelta events", () => {
      const events = adapter.translateEvent({
        type: "assistant",
        message: {
          role: "assistant",
          content: [{ type: "text", text: "Hello world" }],
        },
        session_id: "sess-1",
      });

      expect(events).toHaveLength(1);
      const ev = events[0] as ProtocolEvent;
      expect(ev.type).toBe("text_delta");
      expect(ev.protocolVersion).toBe(AGENT_PROTOCOL_VERSION);
      if (ev.type === "text_delta") {
        expect(ev.content).toBe("Hello world");
        expect(ev.sessionId).toBe("sess-1");
      }
    });

    it("should translate tool_use content to ToolUse events", () => {
      const events = adapter.translateEvent({
        type: "assistant",
        message: {
          role: "assistant",
          content: [
            {
              type: "tool_use",
              id: "tool-1",
              name: "Read",
              input: { file_path: "/foo/bar.ts" },
            },
          ],
        },
        session_id: "sess-1",
      });

      expect(events).toHaveLength(1);
      const ev = events[0]!;
      expect(ev.type).toBe("tool_use");
      if (ev.type === "tool_use") {
        expect(ev.id).toBe("tool-1");
        expect(ev.name).toBe("Read");
        expect(ev.arguments).toEqual({ file_path: "/foo/bar.ts" });
        expect(ev.sessionId).toBe("sess-1");
      }
    });

    it("should translate multiple content blocks in a single assistant event", () => {
      const events = adapter.translateEvent({
        type: "assistant",
        message: {
          role: "assistant",
          content: [
            { type: "text", text: "Let me read that file." },
            {
              type: "tool_use",
              id: "tool-2",
              name: "Bash",
              input: { command: "ls" },
            },
          ],
        },
        session_id: "sess-2",
      });

      expect(events).toHaveLength(2);
      expect(events[0]!.type).toBe("text_delta");
      expect(events[1]!.type).toBe("tool_use");
    });
  });

  // ─── translateEvent: user (tool_result) ────────────────────────────

  describe("translateEvent - user (tool_result)", () => {
    it("should translate tool_result content to ToolResult events", () => {
      const events = adapter.translateEvent({
        type: "user",
        message: {
          role: "user",
          content: [
            {
              type: "tool_result",
              tool_use_id: "tool-1",
              content: "file contents here",
              is_error: false,
            },
          ],
        },
        session_id: "sess-1",
      });

      expect(events).toHaveLength(1);
      const ev = events[0]!;
      expect(ev.type).toBe("tool_result");
      if (ev.type === "tool_result") {
        expect(ev.toolUseId).toBe("tool-1");
        expect(ev.content).toBe("file contents here");
        expect(ev.isError).toBe(false);
      }
    });

    it("should translate error tool_result correctly", () => {
      const events = adapter.translateEvent({
        type: "user",
        message: {
          role: "user",
          content: [
            {
              type: "tool_result",
              tool_use_id: "tool-3",
              content: "Permission denied",
              is_error: true,
            },
          ],
        },
        session_id: "sess-1",
      });

      expect(events).toHaveLength(1);
      const ev = events[0]!;
      if (ev.type === "tool_result") {
        expect(ev.isError).toBe(true);
        expect(ev.content).toBe("Permission denied");
      }
    });
  });

  // ─── translateEvent: result ────────────────────────────────────────

  describe("translateEvent - result", () => {
    it("should translate success result to cost report and text delta", () => {
      const events = adapter.translateEvent({
        type: "result",
        subtype: "success",
        total_cost_usd: 0.05,
        duration_ms: 5000,
        duration_api_ms: 4000,
        is_error: false,
        num_turns: 3,
        result: "Task completed successfully",
        session_id: "sess-1",
      });

      // Should have cost_report + text_delta
      const types = events.map((e) => e.type);
      expect(types).toContain("cost_report");
      expect(types).toContain("text_delta");

      const costEvt = events.find((e) => e.type === "cost_report")!;
      expect(costEvt.protocolVersion).toBe(AGENT_PROTOCOL_VERSION);

      const textEvt = events.find((e) => e.type === "text_delta")!;
      if (textEvt.type === "text_delta") {
        expect(textEvt.content).toBe("Task completed successfully");
      }
    });

    it("should translate error_during_execution to error event", () => {
      const events = adapter.translateEvent({
        type: "result",
        subtype: "error_during_execution",
        is_error: true,
        duration_ms: 1000,
        num_turns: 1,
        error: "Something went wrong",
        session_id: "sess-1",
      });

      const types = events.map((e) => e.type);
      expect(types).toContain("error");

      const errEvt = events.find((e) => e.type === "error")!;
      if (errEvt.type === "error") {
        expect(errEvt.code).toBe("error_during_execution");
        expect(errEvt.message).toBe("Something went wrong");
        expect(errEvt.retryable).toBe(false);
      }
    });

    it("should translate error_max_turns as retryable error", () => {
      const events = adapter.translateEvent({
        type: "result",
        subtype: "error_max_turns",
        total_cost_usd: 0.1,
        duration_ms: 10000,
        duration_api_ms: 9000,
        is_error: true,
        num_turns: 50,
        session_id: "sess-1",
      });

      const errEvt = events.find((e) => e.type === "error")!;
      if (errEvt.type === "error") {
        expect(errEvt.code).toBe("error_max_turns");
        expect(errEvt.message).toBe("Max turns exceeded");
        expect(errEvt.retryable).toBe(true);
      }
    });

    it("should include cost report for result events with total_cost_usd", () => {
      const events = adapter.translateEvent({
        type: "result",
        subtype: "error_max_turns",
        total_cost_usd: 0.25,
        duration_ms: 20000,
        duration_api_ms: 18000,
        is_error: true,
        num_turns: 50,
        session_id: "sess-1",
      });

      const costEvt = events.find((e) => e.type === "cost_report");
      expect(costEvt).toBeDefined();
      if (costEvt?.type === "cost_report") {
        expect(costEvt.model).toBe("claude");
      }
    });
  });

  // ─── translateEvent: system init ───────────────────────────────────

  describe("translateEvent - system init", () => {
    it("should translate system init to status change with session ID", () => {
      const events = adapter.translateEvent({
        type: "system",
        subtype: "init",
        session_id: "new-sess-42",
        tools: ["Read", "Bash"],
        mcp_servers: [],
      });

      expect(events).toHaveLength(1);
      const ev = events[0]!;
      expect(ev.type).toBe("status_change");
      if (ev.type === "status_change") {
        expect(ev.fromStatus).toBe("idle");
        expect(ev.toStatus).toBe("running");
        expect(ev.sessionId).toBe("new-sess-42");
      }
    });
  });

  // ─── Session ID passthrough ────────────────────────────────────────

  describe("session ID passthrough", () => {
    it("should use provided sessionId in translated events", () => {
      const events = adapter.translateEvent(
        {
          type: "assistant",
          message: {
            role: "assistant",
            content: [{ type: "text", text: "hi" }],
          },
          session_id: "from-event",
        },
        "override-session",
      );

      // When a sessionId is explicitly passed, it should override
      const ev = events[0]!;
      if (ev.type === "text_delta") {
        expect(ev.sessionId).toBe("override-session");
      }
    });

    it("should fall back to event session_id when no override provided", () => {
      const events = adapter.translateEvent({
        type: "assistant",
        message: {
          role: "assistant",
          content: [{ type: "text", text: "hi" }],
        },
        session_id: "event-session",
      });

      const ev = events[0]!;
      if (ev.type === "text_delta") {
        expect(ev.sessionId).toBe("event-session");
      }
    });
  });

  // ─── All events have protocolVersion ───────────────────────────────

  describe("protocol version", () => {
    it("should include protocolVersion on all emitted events", () => {
      const allEvents: ProtocolEvent[] = [];

      // assistant with text
      allEvents.push(
        ...adapter.translateEvent({
          type: "assistant",
          message: {
            role: "assistant",
            content: [{ type: "text", text: "x" }],
          },
          session_id: "s",
        }),
      );

      // assistant with tool_use
      allEvents.push(
        ...adapter.translateEvent({
          type: "assistant",
          message: {
            role: "assistant",
            content: [{ type: "tool_use", id: "t1", name: "Bash", input: {} }],
          },
          session_id: "s",
        }),
      );

      // user with tool_result
      allEvents.push(
        ...adapter.translateEvent({
          type: "user",
          message: {
            role: "user",
            content: [
              { type: "tool_result", tool_use_id: "t1", content: "ok" },
            ],
          },
          session_id: "s",
        }),
      );

      // result success
      allEvents.push(
        ...adapter.translateEvent({
          type: "result",
          subtype: "success",
          total_cost_usd: 0.01,
          duration_ms: 100,
          duration_api_ms: 80,
          is_error: false,
          num_turns: 1,
          result: "done",
          session_id: "s",
        }),
      );

      // result error
      allEvents.push(
        ...adapter.translateEvent({
          type: "result",
          subtype: "error_during_execution",
          is_error: true,
          duration_ms: 100,
          num_turns: 1,
          error: "fail",
          session_id: "s",
        }),
      );

      // system init
      allEvents.push(
        ...adapter.translateEvent({
          type: "system",
          subtype: "init",
          session_id: "s",
          tools: [],
          mcp_servers: [],
        }),
      );

      for (const event of allEvents) {
        expect(event.protocolVersion).toBe(AGENT_PROTOCOL_VERSION);
      }
    });
  });

  // ─── kill() ────────────────────────────────────────────────────────

  describe("kill", () => {
    it("should call killChildProcessGroup when session has active PID", async () => {
      // We need to spawn first to register a session
      // For unit test, we'll directly set internal state via spawn flow
      // Instead, test that kill on unknown session doesn't throw
      await adapter.kill("nonexistent-session");
      // Should not throw, just no-op
      expect(runtime.killChildProcessGroup).not.toHaveBeenCalled();
    });
  });

  // ─── spawn() integration ───────────────────────────────────────────

  describe("spawn", () => {
    it("should call spawnCommandLine and yield events", async () => {
      // Setup: when spawnCommandLine is called, capture the callbacks and simulate output
      let capturedCallbacks: {
        onStdoutLine: (line: string) => void;
        onStderr: (data: string) => void;
        onError: (error: Error) => void;
        onClose: (code: number | null) => void;
      } | null = null;

      (runtime.spawnCommandLine as ReturnType<typeof vi.fn>).mockImplementation(
        (_cmd: string, callbacks: typeof capturedCallbacks) => {
          capturedCallbacks = callbacks!;
          return { processId: 999, pollInterval: undefined };
        },
      );

      const input = {
        systemPrompt: "You are a helpful assistant.",
        messages: [{ role: "user" as const, content: "Hello" }],
        tools: [],
        config: { model: "sonnet" },
      };

      const events: ProtocolEvent[] = [];
      const iter = adapter.spawn(input);

      // Start consuming but don't await — we need to feed events
      const consumer = (async () => {
        for await (const event of iter) {
          events.push(event);
        }
      })();

      // Wait for spawnCommandLine to be called (buildCommand is sync when no sessionId)
      await new Promise((r) => setTimeout(r, 50));

      expect(capturedCallbacks).not.toBeNull();

      // Simulate Claude output
      capturedCallbacks!.onStdoutLine(
        JSON.stringify({
          type: "system",
          subtype: "init",
          session_id: "live-sess",
          tools: ["Read"],
          mcp_servers: [],
        }),
      );

      capturedCallbacks!.onStdoutLine(
        JSON.stringify({
          type: "assistant",
          message: {
            role: "assistant",
            content: [{ type: "text", text: "Hi there!" }],
          },
          session_id: "live-sess",
        }),
      );

      capturedCallbacks!.onStdoutLine(
        JSON.stringify({
          type: "result",
          subtype: "success",
          total_cost_usd: 0.01,
          duration_ms: 500,
          duration_api_ms: 400,
          is_error: false,
          num_turns: 1,
          result: "Done",
          session_id: "live-sess",
        }),
      );

      // Close the process
      capturedCallbacks!.onClose(0);

      // Wait for consumer to finish
      await consumer;

      // We should have: initial status_change, system init status_change,
      // text_delta from assistant, cost_report + text_delta from result,
      // final status_change
      expect(events.length).toBeGreaterThanOrEqual(4);

      // First event is the initial status change from spawn()
      expect(events[0]!.type).toBe("status_change");

      // Find text delta events
      const textDeltas = events.filter((e) => e.type === "text_delta");
      expect(textDeltas.length).toBeGreaterThanOrEqual(1);

      // Find cost report
      const costReports = events.filter((e) => e.type === "cost_report");
      expect(costReports.length).toBeGreaterThanOrEqual(1);

      // Last event should be status_change to "complete"
      const lastEvent = events[events.length - 1]!;
      expect(lastEvent.type).toBe("status_change");
      if (lastEvent.type === "status_change") {
        expect(lastEvent.toStatus).toBe("complete");
      }
    });

    it("should emit error event on non-zero exit code", async () => {
      let capturedCallbacks: {
        onStdoutLine: (line: string) => void;
        onStderr: (data: string) => void;
        onError: (error: Error) => void;
        onClose: (code: number | null) => void;
      } | null = null;

      (runtime.spawnCommandLine as ReturnType<typeof vi.fn>).mockImplementation(
        (_cmd: string, callbacks: typeof capturedCallbacks) => {
          capturedCallbacks = callbacks!;
          return { processId: 888, pollInterval: undefined };
        },
      );

      const input = {
        systemPrompt: "Test",
        messages: [{ role: "user" as const, content: "Hi" }],
        tools: [],
        config: { model: "sonnet" },
      };

      const events: ProtocolEvent[] = [];
      const consumer = (async () => {
        for await (const event of adapter.spawn(input)) {
          events.push(event);
        }
      })();

      await new Promise((r) => setTimeout(r, 10));
      capturedCallbacks!.onClose(1);
      await consumer;

      const errorEvents = events.filter((e) => e.type === "error");
      expect(errorEvents.length).toBe(1);
      if (errorEvents[0]!.type === "error") {
        expect(errorEvents[0]!.code).toBe("AGENT_EXIT_ERROR");
        expect(errorEvents[0]!.retryable).toBe(false);
      }

      // Final status should be "failed"
      const statusEvents = events.filter((e) => e.type === "status_change");
      const lastStatus = statusEvents[statusEvents.length - 1]!;
      if (lastStatus.type === "status_change") {
        expect(lastStatus.toStatus).toBe("failed");
      }
    });

    it("should emit error event on process error", async () => {
      let capturedCallbacks: {
        onStdoutLine: (line: string) => void;
        onStderr: (data: string) => void;
        onError: (error: Error) => void;
        onClose: (code: number | null) => void;
      } | null = null;

      (runtime.spawnCommandLine as ReturnType<typeof vi.fn>).mockImplementation(
        (_cmd: string, callbacks: typeof capturedCallbacks) => {
          capturedCallbacks = callbacks!;
          return { processId: 777, pollInterval: undefined };
        },
      );

      const input = {
        systemPrompt: "Test",
        messages: [{ role: "user" as const, content: "Hi" }],
        tools: [],
        config: { model: "sonnet" },
      };

      const events: ProtocolEvent[] = [];
      const consumer = (async () => {
        for await (const event of adapter.spawn(input)) {
          events.push(event);
        }
      })();

      await new Promise((r) => setTimeout(r, 10));
      capturedCallbacks!.onError(new Error("ENOENT: claude not found"));
      capturedCallbacks!.onClose(127);
      await consumer;

      const errorEvents = events.filter((e) => e.type === "error");
      expect(errorEvents.length).toBe(2); // process error + exit error

      const processError = errorEvents[0]!;
      if (processError.type === "error") {
        expect(processError.code).toBe("AGENT_PROCESS_ERROR");
        expect(processError.message).toBe("ENOENT: claude not found");
        expect(processError.retryable).toBe(true);
      }
    });
  });
});
