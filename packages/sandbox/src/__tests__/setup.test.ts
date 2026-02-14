import { describe, it, expect, beforeEach } from "vitest";
import { MockSandboxSession } from "../providers/mock.js";
import { setupSandboxOneTime, setupSandboxEveryTime } from "../setup.js";

describe("setupSandboxOneTime", () => {
  let session: MockSandboxSession;

  beforeEach(() => {
    session = new MockSandboxSession("setup-test");
  });

  it("writes .profile", async () => {
    await setupSandboxOneTime(session, {
      repoUrl: "https://github.com/test/repo.git",
      threadId: "thread-123",
    });

    const profile = session.files.get("/home/user/.profile");
    expect(profile).toContain("export FENNEC=true");
  });

  it("runs git clone with blobless filter", async () => {
    await setupSandboxOneTime(session, {
      repoUrl: "https://github.com/test/repo.git",
      threadId: "thread-123",
    });

    const cloneCmd = session.commandHistory.find((c) =>
      c.command.includes("git clone"),
    );
    expect(cloneCmd).toBeDefined();
    expect(cloneCmd!.command).toContain("--filter=blob:none");
    expect(cloneCmd!.command).toContain("--no-recurse-submodules");
  });

  it("injects gh token into clone URL when provided", async () => {
    await setupSandboxOneTime(session, {
      repoUrl: "https://github.com/test/repo.git",
      threadId: "thread-123",
      ghToken: "ghp_test",
    });

    const cloneCmd = session.commandHistory.find((c) =>
      c.command.includes("git clone"),
    );
    expect(cloneCmd!.command).toContain("x-access-token:ghp_test@");
  });

  it("configures git user", async () => {
    await setupSandboxOneTime(session, {
      repoUrl: "https://github.com/test/repo.git",
      threadId: "thread-123",
      gitUser: { name: "Test User", email: "test@example.com" },
    });

    const configCmd = session.commandHistory.find(
      (c) =>
        c.command.includes("git") && c.command.includes("config user.name"),
    );
    expect(configCmd).toBeDefined();
    expect(configCmd!.command).toContain("Test User");
  });

  it("creates feature branch with thread ID", async () => {
    await setupSandboxOneTime(session, {
      repoUrl: "https://github.com/test/repo.git",
      threadId: "thread-123",
    });

    const branchCmd = session.commandHistory.find((c) =>
      c.command.includes("checkout -b"),
    );
    expect(branchCmd).toBeDefined();
    expect(branchCmd!.command).toContain("fennec/thread-123-");
  });
});

describe("setupSandboxEveryTime", () => {
  let session: MockSandboxSession;

  beforeEach(() => {
    session = new MockSandboxSession("everytime-test");
  });

  it("writes git credentials when token provided", async () => {
    await setupSandboxEveryTime(session, {
      repoUrl: "https://github.com/test/repo.git",
      threadId: "thread-123",
      ghToken: "ghp_test",
    });

    const creds = session.files.get("/home/user/.git-credentials");
    expect(creds).toContain("x-access-token:ghp_test@github.com");
  });

  it("does not write credentials without token", async () => {
    await setupSandboxEveryTime(session, {
      repoUrl: "https://github.com/test/repo.git",
      threadId: "thread-123",
    });

    expect(session.files.has("/home/user/.git-credentials")).toBe(false);
  });
});
