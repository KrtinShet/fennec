import { describe, it, expect, beforeEach } from "vitest";
import { MockSandboxSession } from "../providers/mock.js";
import { installDaemon, updateDaemonIfNeeded } from "../daemon.js";

describe("installDaemon", () => {
  let session: MockSandboxSession;

  beforeEach(() => {
    session = new MockSandboxSession("daemon-test");
  });

  it("creates daemon directory", async () => {
    await installDaemon(session, { daemonBundle: "console.log('daemon')" });

    const mkdirCmd = session.commandHistory.find((c) =>
      c.command.includes("mkdir"),
    );
    expect(mkdirCmd).toBeDefined();
    expect(mkdirCmd!.command).toContain(".fennec");
  });

  it("writes daemon bundle as text", async () => {
    await installDaemon(session, { daemonBundle: "console.log('daemon')" });

    const bundle = session.files.get("/home/user/.fennec/daemon.js");
    expect(bundle).toBe("console.log('daemon')");
  });

  it("writes daemon hash", async () => {
    await installDaemon(session, { daemonBundle: "test-bundle" });

    const hash = session.files.get("/home/user/.fennec/daemon.hash");
    expect(hash).toBeTruthy();
    expect(hash!.length).toBe(16);
  });

  it("writes MCP config when provided", async () => {
    await installDaemon(session, {
      daemonBundle: "bundle",
      mcpConfig: { tools: ["read", "write"] },
    });

    const config = session.files.get("/home/user/.fennec/mcp.json");
    expect(config).toBeDefined();
    const parsed = JSON.parse(config!);
    expect(parsed.tools).toEqual(["read", "write"]);
  });
});

describe("updateDaemonIfNeeded", () => {
  let session: MockSandboxSession;

  beforeEach(() => {
    session = new MockSandboxSession("update-test");
  });

  it("returns true when bundle is new", async () => {
    const updated = await updateDaemonIfNeeded(session, "new-bundle");
    expect(updated).toBe(true);
  });

  it("returns false when bundle hash matches", async () => {
    // Install first
    await installDaemon(session, { daemonBundle: "same-bundle" });
    // Try update with same content
    const updated = await updateDaemonIfNeeded(session, "same-bundle");
    expect(updated).toBe(false);
  });

  it("returns true when bundle hash differs", async () => {
    await installDaemon(session, { daemonBundle: "old-bundle" });
    const updated = await updateDaemonIfNeeded(session, "new-bundle");
    expect(updated).toBe(true);
  });
});
