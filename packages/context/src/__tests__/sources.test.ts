import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, writeFile, mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createCodebaseSource, extractImports } from "../sources/codebase-source.js";
import { createDecisionSource, type DecisionRecord, type DecisionStore } from "../sources/decision-source.js";
import { createKnowledgeSource, type KnowledgeSearchFn } from "../sources/knowledge-source.js";
import { createSessionSource, type SessionStore, type SessionRecord, type SessionMessage } from "../sources/session-source.js";
import { createChunk, wrapSource } from "../sources/base.js";
import type { TaskContext, ContextSource } from "../types.js";

function makeTask(overrides?: Partial<TaskContext>): TaskContext {
  return {
    taskId: "task-001",
    title: "Test task",
    description: "A test task description",
    projectId: "proj-001",
    projectPath: "/tmp/test",
    ...overrides,
  };
}

describe("createChunk", () => {
  it("creates a chunk with estimated token count", () => {
    const chunk = createChunk("test-source", "Hello world", { key: "value" });
    expect(chunk.source).toBe("test-source");
    expect(chunk.content).toBe("Hello world");
    expect(chunk.tokenEstimate).toBeGreaterThan(0);
    expect(chunk.metadata).toEqual({ key: "value" });
  });

  it("handles empty content", () => {
    const chunk = createChunk("test", "", {});
    expect(chunk.tokenEstimate).toBe(0);
  });
});

describe("wrapSource", () => {
  it("wraps a source so errors return empty array", async () => {
    const failingSource: ContextSource = {
      name: "failing",
      async gather(_task: TaskContext) {
        throw new Error("boom");
      },
    };

    const wrapped = wrapSource(failingSource);
    const result = await wrapped.gather(makeTask());

    expect(result).toEqual([]);
    expect(wrapped.name).toBe("failing");
  });

  it("passes through successful results", async () => {
    const goodSource: ContextSource = {
      name: "good",
      async gather(_task: TaskContext) {
        return [createChunk("good", "content", {})];
      },
    };

    const wrapped = wrapSource(goodSource);
    const result = await wrapped.gather(makeTask());

    expect(result).toHaveLength(1);
    expect(result[0]?.content).toBe("content");
  });
});

describe("extractImports", () => {
  it("extracts relative imports", () => {
    const code = `
      import { foo } from "./foo.js";
      import { bar } from "../bar.js";
    `;
    const imports = extractImports(code);
    expect(imports).toContain("./foo.js");
    expect(imports).toContain("../bar.js");
  });

  it("excludes node: built-ins", () => {
    const code = `import { readFile } from "node:fs/promises";`;
    const imports = extractImports(code);
    expect(imports).toHaveLength(0);
  });

  it("handles re-exports", () => {
    const code = `export { thing } from "./thing.js";`;
    const imports = extractImports(code);
    expect(imports).toContain("./thing.js");
  });
});

describe("CodebaseSource", () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), "fennec-codebase-test-"));
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it("gathers directory tree", async () => {
    await mkdir(join(tempDir, "src"), { recursive: true });
    await writeFile(join(tempDir, "src", "index.ts"), "export {};\n");
    await writeFile(join(tempDir, "package.json"), "{}");

    const source = createCodebaseSource();
    const chunks = await source.gather(makeTask({ projectPath: tempDir }));

    const treeChunk = chunks.find(
      (c) => (c.metadata as Record<string, unknown>)["type"] === "directory-tree",
    );
    expect(treeChunk).toBeDefined();
    expect(treeChunk?.content).toContain("src/");
    expect(treeChunk?.content).toContain("package.json");
  });

  it("reads CLAUDE.md if present", async () => {
    await writeFile(join(tempDir, "CLAUDE.md"), "# My Project\n\nRules here.");

    const source = createCodebaseSource();
    const chunks = await source.gather(makeTask({ projectPath: tempDir }));

    const claudeChunk = chunks.find(
      (c) => (c.metadata as Record<string, unknown>)["type"] === "claude-md",
    );
    expect(claudeChunk).toBeDefined();
    expect(claudeChunk?.content).toContain("Rules here.");
  });

  it("reads files within fileScope", async () => {
    await mkdir(join(tempDir, "src"), { recursive: true });
    await writeFile(
      join(tempDir, "src", "auth.ts"),
      'export function login() { return "ok"; }',
    );

    const source = createCodebaseSource();
    const chunks = await source.gather(
      makeTask({
        projectPath: tempDir,
        fileScope: ["src/auth.ts"],
      }),
    );

    const fileChunk = chunks.find(
      (c) => (c.metadata as Record<string, unknown>)["type"] === "file-content",
    );
    expect(fileChunk).toBeDefined();
    expect(fileChunk?.content).toContain("login");
  });

  it("handles non-existent project path gracefully", async () => {
    const source = createCodebaseSource();
    const chunks = await source.gather(
      makeTask({ projectPath: "/tmp/does-not-exist-xyz" }),
    );

    // Should return empty or just skip -- not throw
    expect(chunks).toBeInstanceOf(Array);
  });

  it("ignores node_modules directory", async () => {
    await mkdir(join(tempDir, "node_modules", "some-pkg"), { recursive: true });
    await writeFile(join(tempDir, "node_modules", "some-pkg", "index.js"), "module.exports = {}");
    await writeFile(join(tempDir, "index.ts"), "// root file");

    const source = createCodebaseSource();
    const chunks = await source.gather(makeTask({ projectPath: tempDir }));

    const treeChunk = chunks.find(
      (c) => (c.metadata as Record<string, unknown>)["type"] === "directory-tree",
    );
    expect(treeChunk?.content).not.toContain("node_modules");
  });
});

describe("DecisionSource", () => {
  it("gathers decisions from store", async () => {
    const decisions: DecisionRecord[] = [
      {
        id: "d1",
        projectId: "proj-001",
        title: "Use PostgreSQL",
        rationale: "Better for complex queries",
        context: "Evaluated MongoDB vs PostgreSQL",
        createdAt: new Date("2025-01-15"),
      },
      {
        id: "d2",
        projectId: "proj-001",
        title: "ESM only",
        rationale: "Modern standard",
        context: null,
        createdAt: new Date("2025-01-20"),
      },
    ];

    const store: DecisionStore = {
      async listByProject(_projectId: string) {
        return decisions;
      },
    };

    const source = createDecisionSource(store);
    const chunks = await source.gather(makeTask());

    expect(chunks).toHaveLength(1);
    expect(chunks[0]?.content).toContain("Use PostgreSQL");
    expect(chunks[0]?.content).toContain("Better for complex queries");
    expect(chunks[0]?.content).toContain("ESM only");
    expect(chunks[0]?.metadata["count"]).toBe(2);
  });

  it("returns empty for project with no decisions", async () => {
    const store: DecisionStore = {
      async listByProject(_projectId: string) {
        return [];
      },
    };

    const source = createDecisionSource(store);
    const chunks = await source.gather(makeTask());

    expect(chunks).toHaveLength(0);
  });
});

describe("KnowledgeSource", () => {
  it("gathers relevant knowledge entries", async () => {
    const searchFn: KnowledgeSearchFn = {
      async search(_query: string, _options?: { projectId?: string; limit?: number }) {
        return [
          {
            entry: { type: "decision", content: "We use JWT for auth" },
            score: 0.85,
          },
          {
            entry: { type: "task", content: "Previous auth implementation" },
            score: 0.72,
          },
          {
            entry: { type: "code_change", content: "Minor CSS fix" },
            score: 0.1, // Below threshold
          },
        ];
      },
    };

    const source = createKnowledgeSource(searchFn);
    const chunks = await source.gather(makeTask());

    // Should only include items above 0.3 threshold
    expect(chunks).toHaveLength(2);
    expect(chunks[0]?.content).toContain("JWT for auth");
    expect(chunks[1]?.content).toContain("Previous auth implementation");
  });

  it("returns empty when no results above threshold", async () => {
    const searchFn: KnowledgeSearchFn = {
      async search(_query: string) {
        return [
          { entry: { type: "task", content: "Unrelated" }, score: 0.1 },
        ];
      },
    };

    const source = createKnowledgeSource(searchFn);
    const chunks = await source.gather(makeTask());

    expect(chunks).toHaveLength(0);
  });
});

describe("SessionSource", () => {
  it("gathers past session transcripts", async () => {
    const sessions: SessionRecord[] = [
      {
        id: "sess-1",
        taskId: "task-old-1",
        agentPlugin: "agent-claude-code",
        status: "completed",
        startedAt: new Date("2025-01-10"),
        endedAt: new Date("2025-01-10"),
      },
    ];

    const messages: SessionMessage[] = [
      { role: "system", content: "You are an agent", timestamp: new Date() },
      { role: "agent", content: "I will fix the login bug", timestamp: new Date() },
    ];

    const store: SessionStore = {
      async listCompletedByProject(_projectId: string, _limit: number) {
        return sessions;
      },
      async getMessages(_sessionId: string) {
        return messages;
      },
    };

    const source = createSessionSource(store);
    const chunks = await source.gather(makeTask());

    expect(chunks).toHaveLength(1);
    expect(chunks[0]?.content).toContain("Past Session");
    expect(chunks[0]?.content).toContain("fix the login bug");
    expect(chunks[0]?.content).toContain("agent-claude-code");
  });

  it("returns empty when no completed sessions", async () => {
    const store: SessionStore = {
      async listCompletedByProject(_projectId: string, _limit: number) {
        return [];
      },
      async getMessages(_sessionId: string) {
        return [];
      },
    };

    const source = createSessionSource(store);
    const chunks = await source.gather(makeTask());

    expect(chunks).toHaveLength(0);
  });

  it("skips sessions with no messages", async () => {
    const store: SessionStore = {
      async listCompletedByProject(_projectId: string, _limit: number) {
        return [
          {
            id: "sess-empty",
            taskId: "task-x",
            agentPlugin: "agent-claude-code",
            status: "completed",
            startedAt: new Date(),
            endedAt: new Date(),
          },
        ];
      },
      async getMessages(_sessionId: string) {
        return [];
      },
    };

    const source = createSessionSource(store);
    const chunks = await source.gather(makeTask());

    expect(chunks).toHaveLength(0);
  });
});
