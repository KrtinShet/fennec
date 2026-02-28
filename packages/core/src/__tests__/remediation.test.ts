import { describe, it, expect, vi, beforeEach } from "vitest";
import { EventBus } from "../event-bus.js";
import { PluginLoader } from "../plugin-loader.js";
import { createRemediationEngine, type RemediationConfig } from "../remediation.js";
import type {
  AgentPlugin,
  ScmPlugin,
  PRHandle,
  ReviewComment,
  PluginManifest,
  PluginModule,
  RuntimePlugin,
  WorkspacePlugin,
} from "../types.js";

// --- Helpers ---

function makePR(id = 42): PRHandle {
  return { id, url: `https://github.com/test/repo/pull/${id}`, owner: "test", repo: "repo" };
}

function makeComment(overrides?: Partial<ReviewComment>): ReviewComment {
  return {
    id: 1,
    author: "reviewer",
    body: "Please fix this",
    createdAt: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

function stubAgent(): AgentPlugin {
  return {
    getLaunchCommand: vi.fn(() => ({ command: "claude", args: ["--print"], initialStdin: "" })),
    getEnvironment: vi.fn(() => ({})),
    spawn: vi.fn(async () => ({ sessionId: "s1" })),
    send: vi.fn(async () => {}),
    getActivity: vi.fn(async () => "idle" as const),
    kill: vi.fn(async () => {}),
  };
}

function stubScm(): ScmPlugin {
  return {
    createBranch: vi.fn(async () => {}),
    createPR: vi.fn(async () => makePR()),
    getPRStatus: vi.fn(async () => "open" as const),
    getCIStatus: vi.fn(async () => ({ state: "passing" as const, jobs: [] })),
    getCILogs: vi.fn(async () => "error: test failed\n  at test.ts:42"),
    getReviewComments: vi.fn(async () => [makeComment()]),
  };
}

function stubRuntime(): RuntimePlugin {
  return {
    name: "test-runtime",
    create: vi.fn(async () => ({ id: "s1", runtimeName: "test-runtime", data: {} })),
    destroy: vi.fn(async () => {}),
    sendMessage: vi.fn(async () => {}),
    getOutput: vi.fn(async () => ""),
    isAlive: vi.fn(async () => true),
  };
}

function stubWorkspace(): WorkspacePlugin {
  return {
    create: vi.fn(async () => ({ taskId: "t1", path: "/tmp", branch: "main" })),
    cleanup: vi.fn(async () => {}),
    getPath: vi.fn(() => "/tmp"),
  };
}

function makeModule<T>(slot: string, name: string, instance: T): { manifest: PluginManifest; module: PluginModule<T> } {
  const manifest: PluginManifest = { name, slot: slot as PluginManifest["slot"], version: "1.0.0" };
  const module: PluginModule<T> = { manifest, create: () => instance };
  return { manifest, module };
}

function setupLoader(agent: AgentPlugin, scm?: ScmPlugin): PluginLoader {
  const loader = new PluginLoader();
  const { manifest: m1, module: mod1 } = makeModule("agent", "test-agent", agent);
  const { manifest: m2, module: mod2 } = makeModule("runtime", "test-runtime", stubRuntime());
  const { manifest: m3, module: mod3 } = makeModule("workspace", "test-workspace", stubWorkspace());
  loader.register(m1, mod1);
  loader.register(m2, mod2);
  loader.register(m3, mod3);
  if (scm) {
    const { manifest: m4, module: mod4 } = makeModule("scm", "test-scm", scm);
    loader.register(m4, mod4);
  }
  return loader;
}

const fastConfig: Partial<RemediationConfig> = {
  backoffBaseMs: 1,
  backoffMaxMs: 10,
  resolveWorkspacePath: async () => "/tmp/test-workspace",
};

describe("RemediationEngine", () => {
  let bus: EventBus;
  let agent: AgentPlugin;
  let scm: ScmPlugin;
  let loader: PluginLoader;

  beforeEach(() => {
    bus = new EventBus();
    agent = stubAgent();
    scm = stubScm();
    loader = setupLoader(agent, scm);
  });

  describe("CI failure remediation", () => {
    it("spawns an agent when ci.failed fires", async () => {
      const engine = createRemediationEngine(bus, loader, fastConfig);
      engine.start();

      await bus.emit("ci.failed", { pr: makePR(), jobId: "build", logs: "error log" });

      expect(agent.spawn).toHaveBeenCalledOnce();
      const call = vi.mocked(agent.spawn).mock.calls[0]!;
      expect(call[0].context).toContain("CI job");
      expect(call[0].context).toContain("error log");
    });

    it("fetches CI logs from SCM if not provided in event data", async () => {
      const engine = createRemediationEngine(bus, loader, fastConfig);
      engine.start();

      await bus.emit("ci.failed", { pr: makePR(), jobId: "build" });

      expect(scm.getCILogs).toHaveBeenCalledOnce();
      expect(agent.spawn).toHaveBeenCalledOnce();
    });

    it("tracks attempt count per PR", async () => {
      const engine = createRemediationEngine(bus, loader, fastConfig);
      engine.start();

      const pr = makePR();
      await bus.emit("ci.failed", { pr, jobId: "build" });
      expect(engine.getAttempts(pr).ci).toBe(1);

      await bus.emit("ci.failed", { pr, jobId: "build" });
      expect(engine.getAttempts(pr).ci).toBe(2);
    });

    it("escalates after max retries are exhausted", async () => {
      const notifySpy = vi.fn();
      bus.on("notification.send", notifySpy);

      const engine = createRemediationEngine(bus, loader, {
        ...fastConfig,
        maxCIRetries: 2,
      });
      engine.start();

      const pr = makePR();
      await bus.emit("ci.failed", { pr, jobId: "build" });
      await bus.emit("ci.failed", { pr, jobId: "build" });
      // Third attempt should escalate
      await bus.emit("ci.failed", { pr, jobId: "build" });

      expect(agent.spawn).toHaveBeenCalledTimes(2);
      expect(notifySpy).toHaveBeenCalled();
      const escalation = notifySpy.mock.calls.find(
        (c: Array<{ notification: { type: string } }>) => c[0]?.notification.type === "escalation",
      );
      expect(escalation).toBeDefined();
    });

    it("includes attempt number in the prompt for retries", async () => {
      const engine = createRemediationEngine(bus, loader, fastConfig);
      engine.start();

      const pr = makePR();
      await bus.emit("ci.failed", { pr, jobId: "build" });
      await bus.emit("ci.failed", { pr, jobId: "build" });

      const calls = vi.mocked(agent.spawn).mock.calls;
      expect(calls.length).toBeGreaterThanOrEqual(2);
      const secondCall = calls[1]!;
      expect(secondCall[0].context).toContain("attempt 2");
      expect(secondCall[0].context).toContain("Previous 1 attempt");
    });

    it("emits agent.spawned after spawning", async () => {
      const spawnedSpy = vi.fn();
      bus.on("agent.spawned", spawnedSpy);

      const engine = createRemediationEngine(bus, loader, fastConfig);
      engine.start();

      await bus.emit("ci.failed", { pr: makePR(), jobId: "build" });

      expect(spawnedSpy).toHaveBeenCalledOnce();
    });

    it("emits notification if agent spawn fails", async () => {
      vi.mocked(agent.spawn).mockRejectedValueOnce(new Error("spawn failed"));
      const notifySpy = vi.fn();
      bus.on("notification.send", notifySpy);

      const engine = createRemediationEngine(bus, loader, fastConfig);
      engine.start();

      await bus.emit("ci.failed", { pr: makePR(), jobId: "build" });

      expect(notifySpy).toHaveBeenCalled();
      const call = notifySpy.mock.calls[0]!;
      expect(call[0].notification.type).toBe("warning");
      expect(call[0].notification.body).toContain("spawn failed");
    });
  });

  describe("Review comment remediation", () => {
    it("spawns an agent when review.commented fires", async () => {
      const engine = createRemediationEngine(bus, loader, fastConfig);
      engine.start();

      const comments = [makeComment({ body: "fix the null check" })];
      await bus.emit("review.commented", { pr: makePR(), comments });

      expect(agent.spawn).toHaveBeenCalledOnce();
      const call = vi.mocked(agent.spawn).mock.calls[0]!;
      expect(call[0].context).toContain("fix the null check");
    });

    it("ignores events with empty comments", async () => {
      const engine = createRemediationEngine(bus, loader, fastConfig);
      engine.start();

      await bus.emit("review.commented", { pr: makePR(), comments: [] });

      expect(agent.spawn).not.toHaveBeenCalled();
    });

    it("escalates after max review retries", async () => {
      const notifySpy = vi.fn();
      bus.on("notification.send", notifySpy);

      const engine = createRemediationEngine(bus, loader, {
        ...fastConfig,
        maxReviewRetries: 1,
      });
      engine.start();

      const pr = makePR();
      const comments = [makeComment()];
      await bus.emit("review.commented", { pr, comments });
      await bus.emit("review.commented", { pr, comments });

      expect(agent.spawn).toHaveBeenCalledTimes(1);
      const reviewEscalation = notifySpy.mock.calls.find(
        (c: Array<{ notification: { type: string } }>) => c[0]?.notification.type === "escalation",
      );
      expect(reviewEscalation).toBeDefined();
    });

    it("includes file path and line in prompt when available", async () => {
      const engine = createRemediationEngine(bus, loader, fastConfig);
      engine.start();

      const comments = [makeComment({ path: "src/foo.ts", line: 10, body: "rename this" })];
      await bus.emit("review.commented", { pr: makePR(), comments });

      const call = vi.mocked(agent.spawn).mock.calls[0]!;
      expect(call[0].context).toContain("src/foo.ts:10");
      expect(call[0].context).toContain("rename this");
    });
  });

  describe("Engine lifecycle", () => {
    it("does not respond to events before start()", async () => {
      // Engine created but not started — events should be ignored
      void createRemediationEngine(bus, loader, fastConfig);

      await bus.emit("ci.failed", { pr: makePR(), jobId: "build" });

      expect(agent.spawn).not.toHaveBeenCalled();
    });

    it("does not respond to events after stop()", async () => {
      const engine = createRemediationEngine(bus, loader, fastConfig);
      engine.start();
      engine.stop();

      await bus.emit("ci.failed", { pr: makePR(), jobId: "build" });

      expect(agent.spawn).not.toHaveBeenCalled();
    });

    it("start() is idempotent", async () => {
      const engine = createRemediationEngine(bus, loader, fastConfig);
      engine.start();
      engine.start();

      await bus.emit("ci.failed", { pr: makePR(), jobId: "build" });

      // Should only register handlers once, so spawn is called once not twice
      expect(agent.spawn).toHaveBeenCalledOnce();
    });

    it("resetAttempts clears counters for a PR", async () => {
      const engine = createRemediationEngine(bus, loader, fastConfig);
      engine.start();

      const pr = makePR();
      await bus.emit("ci.failed", { pr, jobId: "build" });
      expect(engine.getAttempts(pr).ci).toBe(1);

      engine.resetAttempts(pr);
      expect(engine.getAttempts(pr).ci).toBe(0);
    });

    it("tracks CI and review attempts independently", async () => {
      const engine = createRemediationEngine(bus, loader, fastConfig);
      engine.start();

      const pr = makePR();
      await bus.emit("ci.failed", { pr, jobId: "build" });
      await bus.emit("review.commented", { pr, comments: [makeComment()] });

      const attempts = engine.getAttempts(pr);
      expect(attempts.ci).toBe(1);
      expect(attempts.review).toBe(1);
    });

    it("works without SCM plugin (logs unavailable)", async () => {
      const loaderNoScm = setupLoader(agent);
      const engine = createRemediationEngine(bus, loaderNoScm, fastConfig);
      engine.start();

      await bus.emit("ci.failed", { pr: makePR(), jobId: "build" });

      expect(agent.spawn).toHaveBeenCalledOnce();
      const call = vi.mocked(agent.spawn).mock.calls[0]!;
      expect(call[0].context).toContain("No CI logs available");
    });
  });
});
