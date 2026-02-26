import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  createContextBuilder,
  type TaskInput,
  type ProjectRecord,
} from "./context-builder.js";

function makeProject(overrides?: Partial<ProjectRecord>): ProjectRecord {
  return {
    id: "proj-001",
    name: "Test Project",
    description: "A test project",
    repoPath: "/tmp/test-repo",
    config: {},
    createdAt: new Date("2025-01-01"),
    updatedAt: new Date("2025-01-01"),
    ...overrides,
  };
}

function makeTask(overrides?: Partial<TaskInput>): TaskInput {
  return {
    id: "task-001",
    projectId: "proj-001",
    title: "Implement login feature",
    description: "Build the login page with email/password authentication.",
    status: "assigned",
    priority: "high",
    workflowType: "full",
    acceptanceCriteria:
      "- Login form renders\n- Validates email format\n- Shows error on invalid credentials",
    assignedTo: "agent-1",
    ...overrides,
  };
}

describe("ContextBuilder", () => {
  let tempDir: string;
  const builder = createContextBuilder();

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), "fennec-test-"));
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it("builds AgentContext with all fields", async () => {
    const claudeMd = "# My Project\n\nSome instructions.";
    await writeFile(join(tempDir, "CLAUDE.md"), claudeMd);

    const project = makeProject({ repoPath: tempDir });
    const task = makeTask();

    const ctx = await builder.build(task, project);

    expect(ctx.workspacePath).toBe(tempDir);
    expect(ctx.systemPrompt).toContain("Test Project");
    expect(ctx.systemPrompt).toContain("Some instructions.");
    expect(ctx.taskPrompt).toContain("Implement login feature");
    expect(ctx.taskPrompt).toContain("Validates email format");
  });

  it("handles missing CLAUDE.md gracefully", async () => {
    const project = makeProject({ repoPath: tempDir });
    const task = makeTask();

    const ctx = await builder.build(task, project);

    expect(ctx.systemPrompt).toContain("Test Project");
    expect(ctx.systemPrompt).not.toContain("CLAUDE.md");
    expect(ctx.rules).toBeUndefined();
  });

  it("includes task title, description, and acceptance criteria in task prompt", async () => {
    const project = makeProject({ repoPath: tempDir });
    const task = makeTask();

    const ctx = await builder.build(task, project);

    expect(ctx.taskPrompt).toContain("# Task: Implement login feature");
    expect(ctx.taskPrompt).toContain(
      "Build the login page with email/password authentication.",
    );
    expect(ctx.taskPrompt).toContain("## Acceptance Criteria");
    expect(ctx.taskPrompt).toContain("Validates email format");
  });

  it("handles task with no description or acceptance criteria", async () => {
    const project = makeProject({ repoPath: tempDir });
    const task = makeTask({
      description: null,
      acceptanceCriteria: null,
    });

    const ctx = await builder.build(task, project);

    expect(ctx.taskPrompt).toContain("# Task: Implement login feature");
    expect(ctx.taskPrompt).not.toContain("## Description");
    expect(ctx.taskPrompt).not.toContain("## Acceptance Criteria");
  });

  it("includes project conventions from config", async () => {
    const project = makeProject({
      repoPath: tempDir,
      config: {
        testCommand: "pnpm test",
        buildCommand: "pnpm build",
        lintCommand: "pnpm lint",
        packageManager: "pnpm",
        language: "TypeScript",
      },
    });
    const task = makeTask();

    const ctx = await builder.build(task, project);

    expect(ctx.systemPrompt).toContain("# Project Conventions");
    expect(ctx.systemPrompt).toContain("Test command: `pnpm test`");
    expect(ctx.systemPrompt).toContain("Build command: `pnpm build`");
    expect(ctx.systemPrompt).toContain("Lint command: `pnpm lint`");
    expect(ctx.systemPrompt).toContain("Package manager: pnpm");
    expect(ctx.systemPrompt).toContain("Primary language: TypeScript");
  });

  it("includes async context reference instructions", async () => {
    const project = makeProject({ repoPath: tempDir });
    const task = makeTask();

    const ctx = await builder.build(task, project);

    expect(ctx.systemPrompt).toContain("# Async Context");
    expect(ctx.systemPrompt).toContain("Git history");
    expect(ctx.systemPrompt).toContain("Knowledge base");
  });

  it("extracts rules from CLAUDE.md Critical Rules section", async () => {
    const claudeMd = [
      "# Project",
      "",
      "## Critical Rules",
      "",
      "### DO NOT modify types.ts",
      "This file is sacred.",
      "",
      "### Build before committing",
      "Always build first.",
      "",
      "## Other Section",
      "",
      "Not a rule.",
    ].join("\n");

    await writeFile(join(tempDir, "CLAUDE.md"), claudeMd);

    const project = makeProject({ repoPath: tempDir });
    const task = makeTask();

    const ctx = await builder.build(task, project);

    expect(ctx.rules).toEqual([
      "DO NOT modify types.ts",
      "Build before committing",
    ]);
  });

  it("returns undefined rules when CLAUDE.md has no Critical Rules section", async () => {
    const claudeMd = "# Project\n\nJust a readme.";
    await writeFile(join(tempDir, "CLAUDE.md"), claudeMd);

    const project = makeProject({ repoPath: tempDir });
    const task = makeTask();

    const ctx = await builder.build(task, project);

    expect(ctx.rules).toBeUndefined();
  });

  it("includes project description in system prompt", async () => {
    const project = makeProject({
      repoPath: tempDir,
      description: "AI orchestrator for development tasks",
    });
    const task = makeTask();

    const ctx = await builder.build(task, project);

    expect(ctx.systemPrompt).toContain(
      "AI orchestrator for development tasks",
    );
  });

  it("handles project with null description", async () => {
    const project = makeProject({
      repoPath: tempDir,
      description: null,
    });
    const task = makeTask();

    const ctx = await builder.build(task, project);

    expect(ctx.systemPrompt).toContain("Test Project");
    expect(ctx.systemPrompt).not.toContain("Project description:");
  });

  it("includes task priority and workflow type in task prompt", async () => {
    const project = makeProject({ repoPath: tempDir });
    const task = makeTask({ priority: "low", workflowType: "light" });

    const ctx = await builder.build(task, project);

    expect(ctx.taskPrompt).toContain("Priority: low");
    expect(ctx.taskPrompt).toContain("Workflow: light");
  });
});
