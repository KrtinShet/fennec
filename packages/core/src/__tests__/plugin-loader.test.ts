import { describe, it, expect } from "vitest";
import { PluginLoader } from "../plugin-loader.js";
import { PluginError } from "../errors.js";
import type { PluginManifest, PluginModule, AgentPlugin, RuntimePlugin, WorkspacePlugin, NotifierPlugin } from "../types.js";

// --- Test doubles ---

function stubAgent(): AgentPlugin {
  return {
    getLaunchCommand: () => ({ command: "claude", args: ["--print"], initialStdin: "" }),
    getEnvironment: () => ({}),
    spawn: async () => ({ sessionId: "s1" }),
    send: async () => {},
    getActivity: async () => "idle",
    kill: async () => {},
  };
}

function stubRuntime(): RuntimePlugin {
  return {
    name: "test-runtime",
    create: async () => ({ id: "s1", runtimeName: "test-runtime", data: {} }),
    destroy: async () => {},
    sendMessage: async () => {},
    getOutput: async () => "",
    isAlive: async () => true,
  };
}

function stubWorkspace(): WorkspacePlugin {
  return {
    create: async () => ({ taskId: "t1", path: "/tmp", branch: "main" }),
    cleanup: async () => {},
    getPath: () => "/tmp",
  };
}

function makeModule<T>(slot: string, name: string, instance: T): { manifest: PluginManifest; module: PluginModule<T> } {
  const manifest: PluginManifest = { name, slot: slot as PluginManifest["slot"], version: "1.0.0" };
  const module: PluginModule<T> = { manifest, create: () => instance };
  return { manifest, module };
}

describe("PluginLoader", () => {
  it("registers and retrieves a plugin by slot", () => {
    const loader = new PluginLoader();
    const agent = stubAgent();
    const { manifest, module } = makeModule("agent", "test-agent", agent);

    loader.register(manifest, module);

    expect(loader.get("agent")).toBe(agent);
  });

  it("throws when getting an unfilled slot", () => {
    const loader = new PluginLoader();
    expect(() => loader.get("agent")).toThrow(PluginError);
  });

  it("getOptional returns undefined for unfilled slot", () => {
    const loader = new PluginLoader();
    expect(loader.getOptional("agent")).toBeUndefined();
  });

  it("getOptional returns instance for filled slot", () => {
    const loader = new PluginLoader();
    const agent = stubAgent();
    const { manifest, module } = makeModule("agent", "test-agent", agent);
    loader.register(manifest, module);

    expect(loader.getOptional("agent")).toBe(agent);
  });

  it("has() returns true for filled slots", () => {
    const loader = new PluginLoader();
    const { manifest, module } = makeModule("agent", "test-agent", stubAgent());
    loader.register(manifest, module);

    expect(loader.has("agent")).toBe(true);
    expect(loader.has("runtime")).toBe(false);
  });

  it("allows multiple plugins per slot", () => {
    const loader = new PluginLoader();
    const agentA = stubAgent();
    const agentB = stubAgent();
    const { manifest: m1, module: mod1 } = makeModule("agent", "agent-a", agentA);
    const { manifest: m2, module: mod2 } = makeModule("agent", "agent-b", agentB);

    loader.register(m1, mod1);
    loader.register(m2, mod2);

    // get() returns the first registered (default)
    expect(loader.get("agent")).toBe(agentA);
  });

  it("throws on duplicate name within the same slot", () => {
    const loader = new PluginLoader();
    const { manifest: m1, module: mod1 } = makeModule("agent", "agent-a", stubAgent());
    const { manifest: m2, module: mod2 } = makeModule("agent", "agent-a", stubAgent());

    loader.register(m1, mod1);
    expect(() => loader.register(m2, mod2)).toThrow(PluginError);
    expect(() => loader.register(m2, mod2)).toThrow(/already registered/);
  });

  it("listPlugins() returns all registered manifests", () => {
    const loader = new PluginLoader();
    const { manifest: m1, module: mod1 } = makeModule("agent", "my-agent", stubAgent());
    const { manifest: m2, module: mod2 } = makeModule("runtime", "my-runtime", stubRuntime());
    loader.register(m1, mod1);
    loader.register(m2, mod2);

    const list = loader.listPlugins();
    expect(list).toHaveLength(2);
    expect(list.map((m) => m.name)).toContain("my-agent");
    expect(list.map((m) => m.name)).toContain("my-runtime");
  });

  it("listPlugins() returns manifests from all plugins across slots", () => {
    const loader = new PluginLoader();
    const { manifest: m1, module: mod1 } = makeModule("agent", "agent-a", stubAgent());
    const { manifest: m2, module: mod2 } = makeModule("agent", "agent-b", stubAgent());
    const { manifest: m3, module: mod3 } = makeModule("runtime", "my-runtime", stubRuntime());
    loader.register(m1, mod1);
    loader.register(m2, mod2);
    loader.register(m3, mod3);

    const list = loader.listPlugins();
    expect(list).toHaveLength(3);
    expect(list.map((m) => m.name)).toEqual(expect.arrayContaining(["agent-a", "agent-b", "my-runtime"]));
  });

  it("validate() reports missing required slots", () => {
    const loader = new PluginLoader();
    const result = loader.validate();

    expect(result.valid).toBe(false);
    expect(result.missing).toContain("agent");
    expect(result.missing).toContain("runtime");
    expect(result.missing).toContain("workspace");
  });

  it("validate() passes when all required slots are filled", () => {
    const loader = new PluginLoader();
    const { manifest: m1, module: mod1 } = makeModule("agent", "a", stubAgent());
    const { manifest: m2, module: mod2 } = makeModule("runtime", "r", stubRuntime());
    const { manifest: m3, module: mod3 } = makeModule("workspace", "w", stubWorkspace());
    loader.register(m1, mod1);
    loader.register(m2, mod2);
    loader.register(m3, mod3);

    const result = loader.validate();
    expect(result.valid).toBe(true);
    expect(result.missing).toHaveLength(0);
  });

  it("validate() does not require optional slots", () => {
    const loader = new PluginLoader();
    const { manifest: m1, module: mod1 } = makeModule("agent", "a", stubAgent());
    const { manifest: m2, module: mod2 } = makeModule("runtime", "r", stubRuntime());
    const { manifest: m3, module: mod3 } = makeModule("workspace", "w", stubWorkspace());
    loader.register(m1, mod1);
    loader.register(m2, mod2);
    loader.register(m3, mod3);
    // notifier, scm, tracker, knowledge, visual are optional

    expect(loader.validate().valid).toBe(true);
  });

  it("supports optional plugin slots alongside required ones", () => {
    const loader = new PluginLoader();
    const { manifest: m1, module: mod1 } = makeModule("agent", "a", stubAgent());
    const { manifest: m2, module: mod2 } = makeModule("runtime", "r", stubRuntime());
    const { manifest: m3, module: mod3 } = makeModule("workspace", "w", stubWorkspace());
    const notifier: NotifierPlugin = { notify: async () => {} };
    const { manifest: m4, module: mod4 } = makeModule("notifier", "n", notifier);

    loader.register(m1, mod1);
    loader.register(m2, mod2);
    loader.register(m3, mod3);
    loader.register(m4, mod4);

    expect(loader.get("notifier")).toBe(notifier);
    expect(loader.validate().valid).toBe(true);
    expect(loader.listPlugins()).toHaveLength(4);
  });

  // --- New multi-registration tests ---

  describe("getByName", () => {
    it("returns a specific plugin by name", () => {
      const loader = new PluginLoader();
      const agentA = stubAgent();
      const agentB = stubAgent();
      const { manifest: m1, module: mod1 } = makeModule("agent", "agent-a", agentA);
      const { manifest: m2, module: mod2 } = makeModule("agent", "agent-b", agentB);

      loader.register(m1, mod1);
      loader.register(m2, mod2);

      expect(loader.getByName("agent", "agent-a")).toBe(agentA);
      expect(loader.getByName("agent", "agent-b")).toBe(agentB);
    });

    it("throws when name is not found in slot", () => {
      const loader = new PluginLoader();
      const { manifest, module } = makeModule("agent", "agent-a", stubAgent());
      loader.register(manifest, module);

      expect(() => loader.getByName("agent", "nonexistent")).toThrow(PluginError);
      expect(() => loader.getByName("agent", "nonexistent")).toThrow(/not found/);
    });

    it("throws when slot has no plugins", () => {
      const loader = new PluginLoader();
      expect(() => loader.getByName("agent", "anything")).toThrow(PluginError);
      expect(() => loader.getByName("agent", "anything")).toThrow(/No plugins registered/);
    });
  });

  describe("getByNameOptional", () => {
    it("returns plugin when found", () => {
      const loader = new PluginLoader();
      const agent = stubAgent();
      const { manifest, module } = makeModule("agent", "my-agent", agent);
      loader.register(manifest, module);

      expect(loader.getByNameOptional("agent", "my-agent")).toBe(agent);
    });

    it("returns undefined when name not found", () => {
      const loader = new PluginLoader();
      const { manifest, module } = makeModule("agent", "agent-a", stubAgent());
      loader.register(manifest, module);

      expect(loader.getByNameOptional("agent", "nonexistent")).toBeUndefined();
    });

    it("returns undefined when slot has no plugins", () => {
      const loader = new PluginLoader();
      expect(loader.getByNameOptional("agent", "anything")).toBeUndefined();
    });
  });

  describe("getAll", () => {
    it("returns all plugins for a slot", () => {
      const loader = new PluginLoader();
      const agentA = stubAgent();
      const agentB = stubAgent();
      const { manifest: m1, module: mod1 } = makeModule("agent", "agent-a", agentA);
      const { manifest: m2, module: mod2 } = makeModule("agent", "agent-b", agentB);

      loader.register(m1, mod1);
      loader.register(m2, mod2);

      const all = loader.getAll("agent");
      expect(all.size).toBe(2);
      expect(all.get("agent-a")).toBe(agentA);
      expect(all.get("agent-b")).toBe(agentB);
    });

    it("returns empty map for unfilled slot", () => {
      const loader = new PluginLoader();
      const all = loader.getAll("agent");
      expect(all.size).toBe(0);
    });
  });

  describe("setDefault", () => {
    it("changes which plugin get() returns", () => {
      const loader = new PluginLoader();
      const agentA = stubAgent();
      const agentB = stubAgent();
      const { manifest: m1, module: mod1 } = makeModule("agent", "agent-a", agentA);
      const { manifest: m2, module: mod2 } = makeModule("agent", "agent-b", agentB);

      loader.register(m1, mod1);
      loader.register(m2, mod2);

      // Default is agent-a (first registered)
      expect(loader.get("agent")).toBe(agentA);

      loader.setDefault("agent", "agent-b");
      expect(loader.get("agent")).toBe(agentB);
    });

    it("throws when name is not registered in slot", () => {
      const loader = new PluginLoader();
      const { manifest, module } = makeModule("agent", "agent-a", stubAgent());
      loader.register(manifest, module);

      expect(() => loader.setDefault("agent", "nonexistent")).toThrow(PluginError);
      expect(() => loader.setDefault("agent", "nonexistent")).toThrow(/not registered/);
    });

    it("throws when slot has no plugins", () => {
      const loader = new PluginLoader();
      expect(() => loader.setDefault("agent", "anything")).toThrow(PluginError);
    });
  });
});
