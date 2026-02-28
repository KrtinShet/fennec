import { describe, it, expect, vi, beforeEach } from "vitest";
import { create, type ClaudeCodePlugin } from "../index.js";
import type {
  AgentSession,
  RuntimePlugin,
  RuntimeHandle,
} from "@fennec/core";
import type { ParsedMessage } from "../parser.js";

// --- Helpers ---

function makeSession(overrides: Partial<AgentSession> = {}): AgentSession {
  return {
    sessionId: `test-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    taskId: "task-1",
    workspacePath: "/tmp/test-workspace",
    context: "Hello, build me a feature",
    ...overrides,
  };
}

function makeRuntimeHandle(overrides: Partial<RuntimeHandle> = {}): RuntimeHandle {
  return {
    id: `rt-${Date.now()}`,
    runtimeName: "process",
    data: {},
    ...overrides,
  };
}

function makeMockRuntimePlugin(overrides: Partial<RuntimePlugin> = {}): RuntimePlugin {
  return {
    name: "mock-runtime",
    create: vi.fn(),
    destroy: vi.fn(),
    sendMessage: vi.fn(),
    getOutput: vi.fn().mockResolvedValue(""),
    isAlive: vi.fn().mockResolvedValue(true),
    onOutput: vi.fn().mockReturnValue(() => {}),
    onExit: vi.fn().mockReturnValue(() => {}),
    ...overrides,
  };
}

// --- Tests ---

describe("ClaudeCodePlugin refactor", () => {
  let plugin: ClaudeCodePlugin;

  beforeEach(() => {
    plugin = create({});
  });

  // ---- getLaunchCommand() ----

  describe("getLaunchCommand", () => {
    it("returns correct command and default args", () => {
      const session = makeSession({ context: "Do the thing" });
      const launch = plugin.getLaunchCommand(session);

      expect(launch.command).toBe("claude");
      expect(launch.args).toEqual([
        "--print",
        "--output-format", "stream-json",
        "--input-format", "stream-json",
        "--verbose",
        "--include-partial-messages",
        "--dangerously-skip-permissions",
      ]);
    });

    it("uses custom cliBin from config", () => {
      const customPlugin = create({ cliBin: "/usr/local/bin/claude-custom" });
      const session = makeSession();
      const launch = customPlugin.getLaunchCommand(session);

      expect(launch.command).toBe("/usr/local/bin/claude-custom");
    });

    it("includes extraArgs in the args list", () => {
      const customPlugin = create({ extraArgs: ["--model", "opus"] });
      const session = makeSession();
      const launch = customPlugin.getLaunchCommand(session);

      expect(launch.args).toContain("--model");
      expect(launch.args).toContain("opus");
      // extraArgs should come after the standard flags
      const modelIdx = launch.args.indexOf("--model");
      const skipPermsIdx = launch.args.indexOf("--dangerously-skip-permissions");
      expect(modelIdx).toBeGreaterThan(skipPermsIdx);
    });

    it("returns correct initialStdin with session context", () => {
      const session = makeSession({ context: "Build the login page" });
      const launch = plugin.getLaunchCommand(session);

      expect(launch.initialStdin).toBeDefined();
      const parsed = JSON.parse(launch.initialStdin!.trim()) as Record<string, unknown>;
      expect(parsed).toEqual({
        type: "user",
        message: { role: "user", content: "Build the login page" },
      });
    });

    it("initialStdin ends with a newline", () => {
      const session = makeSession();
      const launch = plugin.getLaunchCommand(session);

      expect(launch.initialStdin).toBeDefined();
      expect(launch.initialStdin!.endsWith("\n")).toBe(true);
    });
  });

  // ---- getEnvironment() ----

  describe("getEnvironment", () => {
    it("returns a record of string values (no undefined)", () => {
      const env = plugin.getEnvironment();

      for (const value of Object.values(env)) {
        expect(typeof value).toBe("string");
      }
    });

    it("strips CLAUDECODE env var", () => {
      // Set the env var for this test
      const original = process.env["CLAUDECODE"];
      process.env["CLAUDECODE"] = "true";

      try {
        const env = plugin.getEnvironment();
        expect(env["CLAUDECODE"]).toBeUndefined();
      } finally {
        // Restore
        if (original !== undefined) {
          process.env["CLAUDECODE"] = original;
        } else {
          delete process.env["CLAUDECODE"];
        }
      }
    });

    it("strips CLAUDE_CODE_ prefixed env vars", () => {
      const original1 = process.env["CLAUDE_CODE_SESSION"];
      const original2 = process.env["CLAUDE_CODE_API_KEY"];
      process.env["CLAUDE_CODE_SESSION"] = "abc";
      process.env["CLAUDE_CODE_API_KEY"] = "secret";

      try {
        const env = plugin.getEnvironment();
        expect(env["CLAUDE_CODE_SESSION"]).toBeUndefined();
        expect(env["CLAUDE_CODE_API_KEY"]).toBeUndefined();
      } finally {
        if (original1 !== undefined) {
          process.env["CLAUDE_CODE_SESSION"] = original1;
        } else {
          delete process.env["CLAUDE_CODE_SESSION"];
        }
        if (original2 !== undefined) {
          process.env["CLAUDE_CODE_API_KEY"] = original2;
        } else {
          delete process.env["CLAUDE_CODE_API_KEY"];
        }
      }
    });

    it("preserves normal env vars like PATH and HOME", () => {
      const env = plugin.getEnvironment();
      // PATH and HOME should be present
      if (process.env["PATH"]) {
        expect(env["PATH"]).toBe(process.env["PATH"]);
      }
      if (process.env["HOME"]) {
        expect(env["HOME"]).toBe(process.env["HOME"]);
      }
    });
  });

  // ---- attachToRuntime() ----

  describe("attachToRuntime", () => {
    it("wires output parsing from runtime stdout", () => {
      let outputCallback: ((data: string, stream: "stdout" | "stderr") => void) | undefined;

      const mockRuntime = makeMockRuntimePlugin({
        onOutput: vi.fn().mockImplementation(
          (_handle: RuntimeHandle, cb: (data: string, stream: "stdout" | "stderr") => void) => {
            outputCallback = cb;
            return () => {};
          },
        ),
      });

      const handle = makeRuntimeHandle();
      const sessionId = "rt-session-1";

      plugin.attachToRuntime(sessionId, mockRuntime, handle);

      // Verify onOutput was called
      expect(mockRuntime.onOutput).toHaveBeenCalledWith(handle, expect.any(Function));

      // Simulate stdout data — NDJSON line for an assistant message
      const ndjsonLine = JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text: "Hello world" }] } }) + "\n";
      outputCallback!(ndjsonLine, "stdout");

      const messages = plugin.getMessages(sessionId);
      expect(messages.length).toBeGreaterThan(0);
      expect(messages[0]!.type).toBe("assistant");
      expect(messages[0]!.content).toBe("Hello world");
    });

    it("treats stderr data as system messages", () => {
      let outputCallback: ((data: string, stream: "stdout" | "stderr") => void) | undefined;

      const mockRuntime = makeMockRuntimePlugin({
        onOutput: vi.fn().mockImplementation(
          (_handle: RuntimeHandle, cb: (data: string, stream: "stdout" | "stderr") => void) => {
            outputCallback = cb;
            return () => {};
          },
        ),
      });

      const handle = makeRuntimeHandle();
      const sessionId = "rt-session-stderr";

      plugin.attachToRuntime(sessionId, mockRuntime, handle);

      outputCallback!("Warning: something happened", "stderr");

      const messages = plugin.getMessages(sessionId);
      expect(messages.length).toBe(1);
      expect(messages[0]!.type).toBe("system");
      expect(messages[0]!.content).toBe("Warning: something happened");
    });

    it("fires onEvent callbacks for runtime-attached sessions", () => {
      let outputCallback: ((data: string, stream: "stdout" | "stderr") => void) | undefined;

      const mockRuntime = makeMockRuntimePlugin({
        onOutput: vi.fn().mockImplementation(
          (_handle: RuntimeHandle, cb: (data: string, stream: "stdout" | "stderr") => void) => {
            outputCallback = cb;
            return () => {};
          },
        ),
      });

      const handle = makeRuntimeHandle();
      const sessionId = "rt-session-events";

      plugin.attachToRuntime(sessionId, mockRuntime, handle);

      const received: ParsedMessage[] = [];
      plugin.onEvent(sessionId, (msg) => received.push(msg));

      // Send NDJSON
      const line = JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text: "streamed" }] } }) + "\n";
      outputCallback!(line, "stdout");

      expect(received.length).toBeGreaterThan(0);
      expect(received[0]!.content).toBe("streamed");
    });

    it("handles multi-line buffered output correctly", () => {
      let outputCallback: ((data: string, stream: "stdout" | "stderr") => void) | undefined;

      const mockRuntime = makeMockRuntimePlugin({
        onOutput: vi.fn().mockImplementation(
          (_handle: RuntimeHandle, cb: (data: string, stream: "stdout" | "stderr") => void) => {
            outputCallback = cb;
            return () => {};
          },
        ),
      });

      const handle = makeRuntimeHandle();
      const sessionId = "rt-session-buffered";

      plugin.attachToRuntime(sessionId, mockRuntime, handle);

      // Send two lines in one chunk
      const line1 = JSON.stringify({ type: "system", subtype: "init", session_id: "s1", model: "opus", tools: [], permissionMode: "full", claude_code_version: "1.0" });
      const line2 = JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text: "response" }] } });
      outputCallback!(line1 + "\n" + line2 + "\n", "stdout");

      const messages = plugin.getMessages(sessionId);
      expect(messages.length).toBe(2);
      expect(messages[0]!.type).toBe("system");
      expect(messages[1]!.type).toBe("assistant");
    });

    it("handles partial lines across chunks", () => {
      let outputCallback: ((data: string, stream: "stdout" | "stderr") => void) | undefined;

      const mockRuntime = makeMockRuntimePlugin({
        onOutput: vi.fn().mockImplementation(
          (_handle: RuntimeHandle, cb: (data: string, stream: "stdout" | "stderr") => void) => {
            outputCallback = cb;
            return () => {};
          },
        ),
      });

      const handle = makeRuntimeHandle();
      const sessionId = "rt-session-partial";

      plugin.attachToRuntime(sessionId, mockRuntime, handle);

      const fullLine = JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text: "partial test" }] } });

      // Send first half
      outputCallback!(fullLine.slice(0, 20), "stdout");
      expect(plugin.getMessages(sessionId).length).toBe(0); // Not complete yet

      // Send rest with newline
      outputCallback!(fullLine.slice(20) + "\n", "stdout");
      const messages = plugin.getMessages(sessionId);
      expect(messages.length).toBe(1);
      expect(messages[0]!.content).toBe("partial test");
    });
  });

  // ---- getActivity() with runtime-attached sessions ----

  describe("getActivity with runtime attachments", () => {
    it("returns 'active' for recently-attached sessions", async () => {
      const mockRuntime = makeMockRuntimePlugin();
      const handle = makeRuntimeHandle();
      const sessionId = "rt-session-active";

      plugin.attachToRuntime(sessionId, mockRuntime, handle);

      const activity = await plugin.getActivity({ sessionId });
      expect(activity).toBe("active");
    });

    it("returns 'exited' after runtime exit callback fires", async () => {
      let exitCallback: ((code: number | null) => void) | undefined;

      const mockRuntime = makeMockRuntimePlugin({
        onExit: vi.fn().mockImplementation(
          (_handle: RuntimeHandle, cb: (code: number | null) => void) => {
            exitCallback = cb;
            return () => {};
          },
        ),
      });

      const handle = makeRuntimeHandle();
      const sessionId = "rt-session-exited";

      plugin.attachToRuntime(sessionId, mockRuntime, handle);

      // Simulate exit
      exitCallback!(0);

      const activity = await plugin.getActivity({ sessionId });
      expect(activity).toBe("exited");
    });

    it("flushes remaining buffer on exit", () => {
      let outputCallback: ((data: string, stream: "stdout" | "stderr") => void) | undefined;
      let exitCallback: ((code: number | null) => void) | undefined;

      const mockRuntime = makeMockRuntimePlugin({
        onOutput: vi.fn().mockImplementation(
          (_handle: RuntimeHandle, cb: (data: string, stream: "stdout" | "stderr") => void) => {
            outputCallback = cb;
            return () => {};
          },
        ),
        onExit: vi.fn().mockImplementation(
          (_handle: RuntimeHandle, cb: (code: number | null) => void) => {
            exitCallback = cb;
            return () => {};
          },
        ),
      });

      const handle = makeRuntimeHandle();
      const sessionId = "rt-session-flush";

      plugin.attachToRuntime(sessionId, mockRuntime, handle);

      // Send partial line without trailing newline
      const line = JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text: "final message" }] } });
      outputCallback!(line, "stdout");

      // Not flushed yet (no newline)
      expect(plugin.getMessages(sessionId).length).toBe(0);

      // Exit triggers flush
      exitCallback!(0);

      const messages = plugin.getMessages(sessionId);
      expect(messages.length).toBe(1);
      expect(messages[0]!.content).toBe("final message");
    });
  });

  // ---- getMessages() with runtime-attached sessions ----

  describe("getMessages with runtime attachments", () => {
    it("returns empty array for unknown session", () => {
      expect(plugin.getMessages("nonexistent")).toEqual([]);
    });

    it("returns messages accumulated from runtime output", () => {
      let outputCallback: ((data: string, stream: "stdout" | "stderr") => void) | undefined;

      const mockRuntime = makeMockRuntimePlugin({
        onOutput: vi.fn().mockImplementation(
          (_handle: RuntimeHandle, cb: (data: string, stream: "stdout" | "stderr") => void) => {
            outputCallback = cb;
            return () => {};
          },
        ),
      });

      const handle = makeRuntimeHandle();
      const sessionId = "rt-session-msgs";

      plugin.attachToRuntime(sessionId, mockRuntime, handle);

      // Send multiple NDJSON lines
      const line1 = JSON.stringify({ type: "system", subtype: "init", session_id: "s1", model: "opus", tools: ["Bash"], permissionMode: "full", claude_code_version: "1.0" }) + "\n";
      const line2 = JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text: "msg1" }] } }) + "\n";
      const line3 = JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text: "msg2" }] } }) + "\n";

      outputCallback!(line1 + line2 + line3, "stdout");

      const messages = plugin.getMessages(sessionId);
      expect(messages.length).toBe(3);
      expect(messages[0]!.type).toBe("system");
      expect(messages[1]!.content).toBe("msg1");
      expect(messages[2]!.content).toBe("msg2");
    });

    it("returns a copy (not a reference to internal array)", () => {
      let outputCallback: ((data: string, stream: "stdout" | "stderr") => void) | undefined;

      const mockRuntime = makeMockRuntimePlugin({
        onOutput: vi.fn().mockImplementation(
          (_handle: RuntimeHandle, cb: (data: string, stream: "stdout" | "stderr") => void) => {
            outputCallback = cb;
            return () => {};
          },
        ),
      });

      const handle = makeRuntimeHandle();
      const sessionId = "rt-session-copy";

      plugin.attachToRuntime(sessionId, mockRuntime, handle);

      const line = JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text: "test" }] } }) + "\n";
      outputCallback!(line, "stdout");

      const msgs1 = plugin.getMessages(sessionId);
      const msgs2 = plugin.getMessages(sessionId);
      expect(msgs1).not.toBe(msgs2); // Different array instances
      expect(msgs1).toEqual(msgs2);  // Same content
    });
  });

  // ---- send() with runtime-attached sessions ----

  describe("send with runtime attachments", () => {
    it("delegates to runtimePlugin.sendMessage for attached sessions", async () => {
      const mockRuntime = makeMockRuntimePlugin();
      const handle = makeRuntimeHandle();
      const sessionId = "rt-session-send";

      plugin.attachToRuntime(sessionId, mockRuntime, handle);

      await plugin.send({ sessionId }, "Follow up message");

      expect(mockRuntime.sendMessage).toHaveBeenCalledWith(
        handle,
        expect.stringContaining("Follow up message"),
      );
    });

    it("throws when sending to an exited runtime session", async () => {
      let exitCallback: ((code: number | null) => void) | undefined;

      const mockRuntime = makeMockRuntimePlugin({
        onExit: vi.fn().mockImplementation(
          (_handle: RuntimeHandle, cb: (code: number | null) => void) => {
            exitCallback = cb;
            return () => {};
          },
        ),
      });

      const handle = makeRuntimeHandle();
      const sessionId = "rt-session-send-exited";

      plugin.attachToRuntime(sessionId, mockRuntime, handle);
      exitCallback!(1);

      await expect(
        plugin.send({ sessionId }, "too late"),
      ).rejects.toThrow(/already exited/);
    });
  });

  // ---- kill() with runtime-attached sessions ----

  describe("kill with runtime attachments", () => {
    it("cleans up runtime attachment on kill", async () => {
      const unsubOutput = vi.fn();
      const unsubExit = vi.fn();

      const mockRuntime = makeMockRuntimePlugin({
        onOutput: vi.fn().mockReturnValue(unsubOutput),
        onExit: vi.fn().mockReturnValue(unsubExit),
      });

      const handle = makeRuntimeHandle();
      const sessionId = "rt-session-kill";

      plugin.attachToRuntime(sessionId, mockRuntime, handle);

      await plugin.kill({ sessionId });

      // Unsub functions should have been called
      expect(unsubOutput).toHaveBeenCalled();
      expect(unsubExit).toHaveBeenCalled();

      // Session should be gone
      expect(plugin.getMessages(sessionId)).toEqual([]);
    });
  });

  // ---- onEvent() returns noop for unknown sessions ----

  describe("onEvent edge cases", () => {
    it("returns noop unsubscribe for unknown session", () => {
      const unsub = plugin.onEvent("nonexistent", () => {});
      expect(typeof unsub).toBe("function");
      unsub(); // should not throw
    });
  });

  // ---- Plugin module shape ----

  describe("plugin module exports", () => {
    it("exports correct manifest", async () => {
      const mod = await import("../index.js");
      expect(mod.manifest).toEqual({
        name: "claude-code",
        slot: "agent",
        version: "0.2.0",
      });
    });

    it("create() returns plugin with all required methods", () => {
      expect(typeof plugin.getLaunchCommand).toBe("function");
      expect(typeof plugin.getEnvironment).toBe("function");
      expect(typeof plugin.send).toBe("function");
      expect(typeof plugin.getActivity).toBe("function");
      expect(typeof plugin.spawn).toBe("function");
      expect(typeof plugin.kill).toBe("function");
      expect(typeof plugin.getMessages).toBe("function");
      expect(typeof plugin.onEvent).toBe("function");
      expect(typeof plugin.attachToRuntime).toBe("function");
      expect(typeof plugin.spawnInteractive).toBe("function");
      expect(typeof plugin.closeStdin).toBe("function");
    });
  });
});
