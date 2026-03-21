import { describe, it, expect, beforeEach } from "vitest";
import { create, type CodexPlugin } from "../index.js";
import type { AgentSession } from "@fennec/core";

// --- Helpers ---

function makeSession(overrides: Partial<AgentSession> = {}): AgentSession {
  return {
    sessionId: `test-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    taskId: "task-1",
    workspacePath: "/tmp/test-workspace",
    context: "Build me a feature",
    ...overrides,
  };
}

// --- Tests ---

describe("CodexPlugin", () => {
  let plugin: CodexPlugin;

  beforeEach(() => {
    plugin = create({});
  });

  // ---- getLaunchCommand() ----

  describe("getLaunchCommand", () => {
    it("returns 'codex' as the default command", () => {
      const session = makeSession();
      const launch = plugin.getLaunchCommand(session);

      expect(launch.command).toBe("codex");
    });

    it("includes --quiet and --model flags", () => {
      const session = makeSession();
      const launch = plugin.getLaunchCommand(session);

      expect(launch.args).toContain("--quiet");
      expect(launch.args).toContain("--model");
      expect(launch.args).toContain("o4-mini");
    });

    it("includes --full-auto flag for unattended execution", () => {
      const session = makeSession();
      const launch = plugin.getLaunchCommand(session);

      expect(launch.args).toContain("--full-auto");
    });

    it("passes session context as the last positional argument", () => {
      const session = makeSession({ context: "Fix the login bug" });
      const launch = plugin.getLaunchCommand(session);

      // Context should be the last argument
      expect(launch.args[launch.args.length - 1]).toBe("Fix the login bug");
    });

    it("does not include initialStdin (prompt is passed as arg)", () => {
      const session = makeSession();
      const launch = plugin.getLaunchCommand(session);

      expect(launch.initialStdin).toBeUndefined();
    });

    it("uses custom cliBin from config", () => {
      const customPlugin = create({ cliBin: "/usr/local/bin/codex-custom" });
      const session = makeSession();
      const launch = customPlugin.getLaunchCommand(session);

      expect(launch.command).toBe("/usr/local/bin/codex-custom");
    });

    it("uses custom model from config", () => {
      const customPlugin = create({ model: "o3" });
      const session = makeSession();
      const launch = customPlugin.getLaunchCommand(session);

      expect(launch.args).toContain("o3");
      expect(launch.args).not.toContain("o4-mini");
    });

    it("includes extraArgs in the args list", () => {
      const customPlugin = create({ extraArgs: ["--no-color"] });
      const session = makeSession();
      const launch = customPlugin.getLaunchCommand(session);

      expect(launch.args).toContain("--no-color");
    });

    it("places extraArgs before the prompt argument", () => {
      const customPlugin = create({ extraArgs: ["--no-color"] });
      const session = makeSession({ context: "Do the thing" });
      const launch = customPlugin.getLaunchCommand(session);

      const noColorIdx = launch.args.indexOf("--no-color");
      const promptIdx = launch.args.indexOf("Do the thing");
      expect(noColorIdx).toBeLessThan(promptIdx);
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
      const original = process.env["CLAUDECODE"];
      process.env["CLAUDECODE"] = "true";

      try {
        const env = plugin.getEnvironment();
        expect(env["CLAUDECODE"]).toBeUndefined();
      } finally {
        if (original !== undefined) {
          process.env["CLAUDECODE"] = original;
        } else {
          delete process.env["CLAUDECODE"];
        }
      }
    });

    it("preserves normal env vars like PATH and HOME", () => {
      const env = plugin.getEnvironment();
      if (process.env["PATH"]) {
        expect(env["PATH"]).toBe(process.env["PATH"]);
      }
      if (process.env["HOME"]) {
        expect(env["HOME"]).toBe(process.env["HOME"]);
      }
    });
  });

  // ---- Plugin module shape ----

  describe("plugin module exports", () => {
    it("exports correct manifest", async () => {
      const mod = await import("../index.js");
      expect(mod.manifest).toEqual({
        name: "codex",
        slot: "agent",
        version: "0.2.0",
      });
    });

    it("create() returns plugin with all required AgentPlugin methods", () => {
      expect(typeof plugin.getLaunchCommand).toBe("function");
      expect(typeof plugin.getEnvironment).toBe("function");
      expect(typeof plugin.send).toBe("function");
      expect(typeof plugin.getActivity).toBe("function");
      expect(typeof plugin.spawn).toBe("function");
      expect(typeof plugin.kill).toBe("function");
    });

    it("create() returns plugin with extended CodexPlugin methods", () => {
      expect(typeof plugin.getMessages).toBe("function");
      expect(typeof plugin.onEvent).toBe("function");
      expect(typeof plugin.attachToRuntime).toBe("function");
    });
  });

  // ---- getMessages / onEvent edge cases ----

  describe("getMessages", () => {
    it("returns empty array for unknown session", () => {
      expect(plugin.getMessages("nonexistent")).toEqual([]);
    });
  });

  describe("onEvent", () => {
    it("returns noop unsubscribe for unknown session", () => {
      const unsub = plugin.onEvent("nonexistent", () => {});
      expect(typeof unsub).toBe("function");
      unsub(); // should not throw
    });
  });
});
