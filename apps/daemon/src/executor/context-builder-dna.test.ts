import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  createContextBuilder,
  type TaskInput,
  type ProjectRecord,
  type DNAStoreLike,
} from "./context-builder.js";

// ── Helpers ────────────────────────────────────────────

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

function makeDNAStore(dna: Awaited<ReturnType<DNAStoreLike["get"]>>): DNAStoreLike {
  return {
    get: async (_projectId: string) => dna,
  };
}

const sampleDNA = {
  id: "dna-001",
  projectId: "proj-001",
  name: "Test Project",
  description: "A test project",
  stack: ["TypeScript", "React", "Node.js"],
  packageManager: "pnpm",
  testFramework: "vitest",
  buildTool: "tsc",
  language: "TypeScript",
  monorepo: true,
  conventions: { codeStyle: "functional", naming: "camelCase" },
};

// ── Tests ──────────────────────────────────────────────

describe("ContextBuilder with DNA injection", () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), "fennec-ctx-dna-"));
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it("includes DNA context in system prompt when DNA store returns data", async () => {
    const dnaStore = makeDNAStore(sampleDNA);
    const builder = createContextBuilder(undefined, undefined, undefined, undefined, dnaStore);

    const project = makeProject({ repoPath: tempDir });
    const task = makeTask();

    const ctx = await builder.build(task, project);

    expect(ctx.systemPrompt).toContain("# Project DNA");
    expect(ctx.systemPrompt).toContain("Language: TypeScript");
    expect(ctx.systemPrompt).toContain("Package manager: pnpm");
    expect(ctx.systemPrompt).toContain("Test framework: vitest");
    expect(ctx.systemPrompt).toContain("Build tool: tsc");
    expect(ctx.systemPrompt).toContain("Stack: TypeScript, React, Node.js");
    expect(ctx.systemPrompt).toContain("Monorepo: yes");
    expect(ctx.systemPrompt).toContain("codeStyle");
  });

  it("writes .autodev-context.json to workspace", async () => {
    const dnaStore = makeDNAStore(sampleDNA);
    const builder = createContextBuilder(undefined, undefined, undefined, undefined, dnaStore);

    const project = makeProject({ repoPath: tempDir });
    const task = makeTask();

    await builder.build(task, project);

    const contextFile = await readFile(
      join(tempDir, ".autodev-context.json"),
      "utf-8",
    );
    const parsed = JSON.parse(contextFile);

    expect(parsed.projectId).toBe("proj-001");
    expect(parsed.projectName).toBe("Test Project");
    expect(parsed.dna.stack).toEqual(["TypeScript", "React", "Node.js"]);
    expect(parsed.dna.packageManager).toBe("pnpm");
    expect(parsed.dna.testFramework).toBe("vitest");
    expect(parsed.dna.monorepo).toBe(true);
    expect(parsed.task.id).toBe("task-001");
    expect(parsed.task.title).toBe("Implement login feature");
  });

  it("does not include DNA when store returns null", async () => {
    const dnaStore = makeDNAStore(null);
    const builder = createContextBuilder(undefined, undefined, undefined, undefined, dnaStore);

    const project = makeProject({ repoPath: tempDir });
    const task = makeTask();

    const ctx = await builder.build(task, project);

    expect(ctx.systemPrompt).not.toContain("# Project DNA");
  });

  it("does not include DNA when no store is provided", async () => {
    const builder = createContextBuilder();

    const project = makeProject({ repoPath: tempDir });
    const task = makeTask();

    const ctx = await builder.build(task, project);

    expect(ctx.systemPrompt).not.toContain("# Project DNA");
  });

  it("handles DNA store errors gracefully", async () => {
    const dnaStore: DNAStoreLike = {
      get: async () => { throw new Error("DB connection failed"); },
    };
    const builder = createContextBuilder(undefined, undefined, undefined, undefined, dnaStore);

    const project = makeProject({ repoPath: tempDir });
    const task = makeTask();

    // Should not throw
    const ctx = await builder.build(task, project);

    expect(ctx.systemPrompt).not.toContain("# Project DNA");
    expect(ctx.systemPrompt).toContain("Test Project");
  });

  it("includes DNA conventions in system prompt", async () => {
    const dna = {
      ...sampleDNA,
      conventions: {
        importStyle: "named imports only",
        errorHandling: "use Result types",
      },
    };
    const dnaStore = makeDNAStore(dna);
    const builder = createContextBuilder(undefined, undefined, undefined, undefined, dnaStore);

    const project = makeProject({ repoPath: tempDir });
    const task = makeTask();

    const ctx = await builder.build(task, project);

    expect(ctx.systemPrompt).toContain("importStyle: named imports only");
    expect(ctx.systemPrompt).toContain("errorHandling: use Result types");
  });

  it("does not write .autodev-context.json when DNA is null", async () => {
    const dnaStore = makeDNAStore(null);
    const builder = createContextBuilder(undefined, undefined, undefined, undefined, dnaStore);

    const project = makeProject({ repoPath: tempDir });
    const task = makeTask();

    await builder.build(task, project);

    // File should not exist
    try {
      await readFile(join(tempDir, ".autodev-context.json"), "utf-8");
      // If we get here, the file exists when it shouldn't
      expect.fail(".autodev-context.json should not have been written");
    } catch {
      // Expected: file does not exist
    }
  });
});
