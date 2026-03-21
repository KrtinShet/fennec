import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { writeFile, readFile, rm, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  generateHookConfig,
  installHooks,
} from "../claude-code-hooks.js";

// --- Helpers ---

let testDir: string;

beforeEach(async () => {
  testDir = join(tmpdir(), `fennec-hooks-test-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  await mkdir(testDir, { recursive: true });
});

afterEach(async () => {
  await rm(testDir, { recursive: true, force: true });
});

// --- Tests ---

describe("generateHookConfig", () => {
  it("returns preSession and postSession hooks with correct commands", () => {
    const config = generateHookConfig("proj-123", "/home/user/my-project");

    expect(config.preSession.command).toContain("fennec context build");
    expect(config.preSession.command).toContain("--project-id proj-123");
    expect(config.preSession.command).toContain("--project-path /home/user/my-project");
    expect(config.preSession.description).toBeTruthy();

    expect(config.postSession.command).toContain("fennec context build");
    expect(config.postSession.command).toContain("--notify");
    expect(config.postSession.command).toContain("--project-id proj-123");
    expect(config.postSession.description).toBeTruthy();
  });

  it("includes the projectId in descriptions", () => {
    const config = generateHookConfig("my-project", "/tmp/proj");

    expect(config.preSession.description).toContain("my-project");
    expect(config.postSession.description).toContain("my-project");
  });

  it("uses different commands for pre and post session", () => {
    const config = generateHookConfig("proj-1", "/tmp/proj");

    // Post should have --notify, pre should not
    expect(config.preSession.command).not.toContain("--notify");
    expect(config.postSession.command).toContain("--notify");
  });
});

describe("installHooks", () => {
  it("creates .claude directory and settings.json if they do not exist", async () => {
    const config = generateHookConfig("proj-1", testDir);
    await installHooks(testDir, config);

    const settingsPath = join(testDir, ".claude", "settings.json");
    const raw = await readFile(settingsPath, "utf-8");
    const settings = JSON.parse(raw);

    expect(settings.hooks).toBeDefined();
    expect(settings.hooks.PreToolUse).toBeInstanceOf(Array);
    expect(settings.hooks.Stop).toBeInstanceOf(Array);
  });

  it("adds PreToolUse hook with the correct command", async () => {
    const config = generateHookConfig("proj-1", testDir);
    await installHooks(testDir, config);

    const settingsPath = join(testDir, ".claude", "settings.json");
    const settings = JSON.parse(await readFile(settingsPath, "utf-8"));

    const preToolUse = settings.hooks.PreToolUse;
    expect(preToolUse).toHaveLength(1);
    expect(preToolUse[0].hooks).toHaveLength(1);
    expect(preToolUse[0].hooks[0].type).toBe("command");
    expect(preToolUse[0].hooks[0].command).toContain("fennec context build");
  });

  it("adds Stop hook with the correct command", async () => {
    const config = generateHookConfig("proj-1", testDir);
    await installHooks(testDir, config);

    const settingsPath = join(testDir, ".claude", "settings.json");
    const settings = JSON.parse(await readFile(settingsPath, "utf-8"));

    const stop = settings.hooks.Stop;
    expect(stop).toHaveLength(1);
    expect(stop[0].hooks[0].command).toContain("--notify");
  });

  it("preserves existing settings when merging hooks", async () => {
    const claudeDir = join(testDir, ".claude");
    await mkdir(claudeDir, { recursive: true });
    const settingsPath = join(claudeDir, "settings.json");

    // Write existing settings with custom fields
    const existingSettings = {
      customField: "preserve-me",
      hooks: {
        Notification: [
          {
            matcher: "",
            hooks: [{ type: "command", command: "echo notification" }],
          },
        ],
      },
    };
    await writeFile(settingsPath, JSON.stringify(existingSettings), "utf-8");

    const config = generateHookConfig("proj-1", testDir);
    await installHooks(testDir, config);

    const settings = JSON.parse(await readFile(settingsPath, "utf-8"));

    // Custom field should be preserved
    expect(settings.customField).toBe("preserve-me");

    // Existing hooks should be preserved
    expect(settings.hooks.Notification).toHaveLength(1);
    expect(settings.hooks.Notification[0].hooks[0].command).toBe("echo notification");

    // New hooks should be added
    expect(settings.hooks.PreToolUse).toHaveLength(1);
    expect(settings.hooks.Stop).toHaveLength(1);
  });

  it("replaces existing fennec hooks on re-install", async () => {
    // First install
    const config1 = generateHookConfig("proj-1", testDir);
    await installHooks(testDir, config1);

    // Second install with different project
    const config2 = generateHookConfig("proj-2", testDir);
    await installHooks(testDir, config2);

    const settingsPath = join(testDir, ".claude", "settings.json");
    const settings = JSON.parse(await readFile(settingsPath, "utf-8"));

    // Should still have only 1 entry per hook type (replaced, not duplicated)
    expect(settings.hooks.PreToolUse).toHaveLength(1);
    expect(settings.hooks.Stop).toHaveLength(1);

    // Should have the updated project ID
    expect(settings.hooks.PreToolUse[0].hooks[0].command).toContain("proj-2");
    expect(settings.hooks.Stop[0].hooks[0].command).toContain("proj-2");
  });

  it("handles malformed existing settings.json gracefully", async () => {
    const claudeDir = join(testDir, ".claude");
    await mkdir(claudeDir, { recursive: true });
    await writeFile(join(claudeDir, "settings.json"), "not json!", "utf-8");

    const config = generateHookConfig("proj-1", testDir);
    // Should not throw — starts fresh
    await installHooks(testDir, config);

    const settings = JSON.parse(
      await readFile(join(claudeDir, "settings.json"), "utf-8"),
    );
    expect(settings.hooks.PreToolUse).toHaveLength(1);
  });
});
