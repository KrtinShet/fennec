import { describe, it, expect, beforeEach } from "vitest";
import { MockProvider, MockSandboxSession } from "../providers/mock.js";

describe("MockProvider", () => {
  let provider: MockProvider;

  beforeEach(() => {
    provider = new MockProvider();
  });

  it("creates a new sandbox session", async () => {
    const session = await provider.getOrCreateSandbox(null, {
      provider: "mock",
    });
    expect(session).toBeInstanceOf(MockSandboxSession);
    expect(session.sandboxId).toMatch(/^mock-/);
    expect(session.sandboxProvider).toBe("mock");
  });

  it("creates a sandbox with explicit ID", async () => {
    const session = await provider.getOrCreateSandbox("my-sandbox", {
      provider: "mock",
    });
    expect(session.sandboxId).toBe("my-sandbox");
  });

  it("returns existing sandbox by ID", async () => {
    const session1 = await provider.getOrCreateSandbox("test-1", {
      provider: "mock",
    });
    const session2 = await provider.getOrCreateSandbox("test-1", {
      provider: "mock",
    });
    expect(session1).toBe(session2);
  });

  it("returns null for non-existent sandbox", async () => {
    const result = await provider.getSandboxOrNull("nonexistent");
    expect(result).toBeNull();
  });

  it("finds existing sandbox via getSandboxOrNull", async () => {
    await provider.getOrCreateSandbox("find-me", { provider: "mock" });
    const found = await provider.getSandboxOrNull("find-me");
    expect(found).not.toBeNull();
    expect(found!.sandboxId).toBe("find-me");
  });

  it("removes sandbox on hibernate", async () => {
    await provider.getOrCreateSandbox("hib-test", { provider: "mock" });
    await provider.hibernateById("hib-test");
    const found = await provider.getSandboxOrNull("hib-test");
    expect(found).toBeNull();
  });

  it("extendLife is a no-op", async () => {
    await expect(provider.extendLife("anything")).resolves.toBeUndefined();
  });
});

describe("MockSandboxSession", () => {
  let session: MockSandboxSession;

  beforeEach(() => {
    session = new MockSandboxSession("test-session");
  });

  it("has correct default paths", () => {
    expect(session.homeDir).toBe("/home/user");
    expect(session.repoDir).toBe("/home/user/repo");
  });

  it("records command history", async () => {
    await session.runCommand("echo hello");
    await session.runCommand("ls -la", { cwd: "/tmp" });
    expect(session.commandHistory).toHaveLength(2);
    expect(session.commandHistory[0].command).toBe("echo hello");
    expect(session.commandHistory[1].options?.cwd).toBe("/tmp");
  });

  it("records background commands", async () => {
    await session.runBackgroundCommand("sleep 10");
    expect(session.commandHistory).toHaveLength(1);
  });

  it("handles file read/write", async () => {
    await session.writeTextFile("/test.txt", "hello world");
    const content = await session.readTextFile("/test.txt");
    expect(content).toBe("hello world");
  });

  it("handles binary file write", async () => {
    const data = new TextEncoder().encode("binary data");
    await session.writeFile("/bin.dat", data);
    const content = await session.readTextFile("/bin.dat");
    expect(content).toBe("binary data");
  });

  it("returns empty string for missing files", async () => {
    const content = await session.readTextFile("/missing.txt");
    expect(content).toBe("");
  });

  it("tracks hibernate state", async () => {
    expect(session.isHibernated).toBe(false);
    await session.hibernate();
    expect(session.isHibernated).toBe(true);
  });

  it("tracks shutdown state", async () => {
    expect(session.isShutdown).toBe(false);
    await session.shutdown();
    expect(session.isShutdown).toBe(true);
  });
});
