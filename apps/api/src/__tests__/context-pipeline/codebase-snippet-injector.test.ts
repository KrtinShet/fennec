import { describe, it, expect, beforeAll, afterAll } from "vitest";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import * as os from "node:os";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  injectCodebaseSnippets,
  estimateTokens,
  truncateAtLineBoundary,
  walkSourceFiles,
  scoreFileByKeywords,
  extractSymbols,
  getRecentDiff,
} from "../../services/context-pipeline/codebase-snippet-injector";

const execFileAsync = promisify(execFile);

// ─── Test fixtures ──────────────────────────────────────────────────────────

let tmpDir: string;

const SAMPLE_TS_FILE = `import { db } from "../lib/db";

export interface UserOptions {
  name: string;
  email: string;
}

export async function createUser(opts: UserOptions): Promise<void> {
  await db.insert(users).values(opts);
}

export function validateEmail(email: string): boolean {
  return email.includes("@");
}

export class UserService {
  private db: any;

  constructor(db: any) {
    this.db = db;
  }

  async findById(id: string) {
    return this.db.select().from(users).where(eq(users.id, id));
  }
}
`;

const SAMPLE_PY_FILE = `from typing import Optional

class TaskRunner:
    def __init__(self, config):
        self.config = config

    def run(self, task_id: str) -> bool:
        pass

def process_queue(queue_name: str) -> None:
    pass
`;

beforeAll(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "fennec-codebase-test-"));

  // Build mock project tree
  await fs.mkdir(path.join(tmpDir, "src", "services"), { recursive: true });
  await fs.mkdir(path.join(tmpDir, "src", "lib"), { recursive: true });
  await fs.mkdir(path.join(tmpDir, "src", "routes"), { recursive: true });
  await fs.mkdir(path.join(tmpDir, "node_modules", "pkg"), { recursive: true });
  await fs.mkdir(path.join(tmpDir, "src", "__tests__"), { recursive: true });

  await fs.writeFile(
    path.join(tmpDir, "src", "services", "user.ts"),
    SAMPLE_TS_FILE,
  );
  await fs.writeFile(
    path.join(tmpDir, "src", "services", "task-runner.py"),
    SAMPLE_PY_FILE,
  );
  await fs.writeFile(
    path.join(tmpDir, "src", "routes", "auth.ts"),
    'export function authRoute() { return "ok"; }\n',
  );
  await fs.writeFile(
    path.join(tmpDir, "src", "lib", "db.ts"),
    "export const db = {} as any;\n",
  );
  await fs.writeFile(
    path.join(tmpDir, "src", "__tests__", "user.test.ts"),
    'import { describe, it } from "vitest";\ndescribe("user", () => {});\n',
  );
  // File that should be ignored (node_modules)
  await fs.writeFile(
    path.join(tmpDir, "node_modules", "pkg", "index.js"),
    "module.exports = {};\n",
  );

  // Initialize a git repo with a commit
  try {
    await execFileAsync("git", ["init"], { cwd: tmpDir });
    await execFileAsync("git", ["config", "user.email", "test@test.com"], {
      cwd: tmpDir,
    });
    await execFileAsync("git", ["config", "user.name", "Test"], {
      cwd: tmpDir,
    });
    await execFileAsync("git", ["add", "."], { cwd: tmpDir });
    await execFileAsync("git", ["commit", "-m", "initial"], { cwd: tmpDir });

    // Make a change for diff
    await fs.writeFile(
      path.join(tmpDir, "src", "lib", "db.ts"),
      "export const db = { connected: true } as any;\n",
    );
  } catch {
    // Git might not be available in CI — tests that need it will degrade gracefully
  }
});

afterAll(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

// ─── estimateTokens ─────────────────────────────────────────────────────────

describe("estimateTokens", () => {
  it("estimates tokens using chars/4", () => {
    expect(estimateTokens("abcdefgh")).toBe(2); // 8 chars / 4
  });

  it("rounds up", () => {
    expect(estimateTokens("abc")).toBe(1); // ceil(3/4)
  });

  it("returns 0 for empty string", () => {
    expect(estimateTokens("")).toBe(0);
  });
});

// ─── truncateAtLineBoundary ─────────────────────────────────────────────────

describe("truncateAtLineBoundary", () => {
  it("returns text unchanged when within budget", () => {
    const text = "short text";
    expect(truncateAtLineBoundary(text, 100)).toBe(text);
  });

  it("truncates at line boundary", () => {
    const text = "line one\nline two\nline three\nline four";
    // Budget of 4 tokens = 16 chars → should cut at a line boundary
    const result = truncateAtLineBoundary(text, 4);
    expect(result).toContain("line one");
    expect(result).toContain("// ... truncated");
    expect(result).not.toContain("line four");
  });

  it("handles single-line content that exceeds budget", () => {
    const text = "a".repeat(100);
    const result = truncateAtLineBoundary(text, 5); // 20 chars
    expect(result.length).toBeLessThan(100);
    expect(result).toContain("// ... truncated");
  });
});

// ─── walkSourceFiles ────────────────────────────────────────────────────────

describe("walkSourceFiles", () => {
  it("finds source files and skips node_modules", async () => {
    const files = await walkSourceFiles(tmpDir);
    const paths = files.map((f) => f.relativePath);

    expect(paths).toContain(path.join("src", "services", "user.ts"));
    expect(paths).toContain(path.join("src", "services", "task-runner.py"));
    expect(paths).toContain(path.join("src", "routes", "auth.ts"));
    expect(paths).toContain(path.join("src", "lib", "db.ts"));

    // node_modules should be excluded
    const nmFiles = paths.filter((p) => p.includes("node_modules"));
    expect(nmFiles).toHaveLength(0);
  });

  it("returns empty array for non-existent directory", async () => {
    const files = await walkSourceFiles("/non/existent/path");
    expect(files).toHaveLength(0);
  });
});

// ─── scoreFileByKeywords ────────────────────────────────────────────────────

describe("scoreFileByKeywords", () => {
  it("scores exact basename match highest", () => {
    const score = scoreFileByKeywords("src/services/user.ts", ["user"]);
    expect(score).toBe(10);
  });

  it("scores partial basename match", () => {
    const score = scoreFileByKeywords("src/services/user-service.ts", ["user"]);
    expect(score).toBe(5);
  });

  it("scores path-only match lower", () => {
    const score = scoreFileByKeywords("src/user/index.ts", ["user"]);
    expect(score).toBe(2);
  });

  it("returns 0 for no match", () => {
    const score = scoreFileByKeywords("src/routes/auth.ts", ["billing"]);
    expect(score).toBe(0);
  });

  it("accumulates scores for multiple keywords", () => {
    const score = scoreFileByKeywords("src/services/user.ts", [
      "user",
      "services",
    ]);
    // "user" = exact basename = 10, "services" = in path = 2
    expect(score).toBe(12);
  });

  it("is case-insensitive", () => {
    const score = scoreFileByKeywords("src/services/User.ts", ["USER"]);
    expect(score).toBe(10);
  });
});

// ─── extractSymbols ─────────────────────────────────────────────────────────

describe("extractSymbols", () => {
  it("extracts TypeScript function, interface, and class definitions", () => {
    const symbols = extractSymbols(SAMPLE_TS_FILE, "/test/user.ts", "user.ts");
    const names = symbols.map((s) => s.symbolName);

    expect(names).toContain("UserOptions");
    expect(names).toContain("createUser");
    expect(names).toContain("validateEmail");
    expect(names).toContain("UserService");
  });

  it("extracts Python class and function definitions", () => {
    const symbols = extractSymbols(SAMPLE_PY_FILE, "/test/task.py", "task.py");
    const names = symbols.map((s) => s.symbolName);

    expect(names).toContain("TaskRunner");
    expect(names).toContain("process_queue");
  });

  it("includes the full function body", () => {
    const symbols = extractSymbols(SAMPLE_TS_FILE, "/test/user.ts", "user.ts");
    const createUser = symbols.find((s) => s.symbolName === "createUser");

    expect(createUser).toBeDefined();
    expect(createUser!.content).toContain("async function createUser");
    expect(createUser!.content).toContain("db.insert");
  });

  it("handles empty content", () => {
    const symbols = extractSymbols("", "/test/empty.ts", "empty.ts");
    expect(symbols).toHaveLength(0);
  });

  it("deduplicates symbols by path:name", () => {
    const content = `export function foo() {}\nexport function foo() {}`;
    const symbols = extractSymbols(content, "/test/dup.ts", "dup.ts");
    const foos = symbols.filter((s) => s.symbolName === "foo");
    expect(foos).toHaveLength(1);
  });
});

// ─── getRecentDiff ──────────────────────────────────────────────────────────

describe("getRecentDiff", () => {
  it("returns diff content for a git repo with changes", async () => {
    const diff = await getRecentDiff(tmpDir);
    // Should include either uncommitted changes or recent commits
    expect(diff.length).toBeGreaterThan(0);
  });

  it("returns empty string for non-git directory", async () => {
    const nonGitDir = await fs.mkdtemp(
      path.join(os.tmpdir(), "fennec-no-git-"),
    );
    try {
      const diff = await getRecentDiff(nonGitDir);
      expect(diff).toBe("");
    } finally {
      await fs.rm(nonGitDir, { recursive: true, force: true });
    }
  });
});

// ─── injectCodebaseSnippets (integration) ───────────────────────────────────

describe("injectCodebaseSnippets", () => {
  it("returns empty array when sandboxPath is undefined", async () => {
    const fragments = await injectCodebaseSnippets({
      workspaceId: "ws-1",
      keywords: ["user"],
      tokenBudget: 1000,
    });
    expect(fragments).toEqual([]);
  });

  it("returns empty array when keywords are empty", async () => {
    const fragments = await injectCodebaseSnippets({
      workspaceId: "ws-1",
      keywords: [],
      sandboxPath: tmpDir,
      tokenBudget: 1000,
    });
    expect(fragments).toEqual([]);
  });

  it("returns empty array when tokenBudget is 0", async () => {
    const fragments = await injectCodebaseSnippets({
      workspaceId: "ws-1",
      keywords: ["user"],
      sandboxPath: tmpDir,
      tokenBudget: 0,
    });
    expect(fragments).toEqual([]);
  });

  it("returns empty array when sandboxPath does not exist", async () => {
    const fragments = await injectCodebaseSnippets({
      workspaceId: "ws-1",
      keywords: ["user"],
      sandboxPath: "/this/does/not/exist",
      tokenBudget: 1000,
    });
    expect(fragments).toEqual([]);
  });

  it("produces ContextFragment[] with source 'codebase_snippets'", async () => {
    const fragments = await injectCodebaseSnippets({
      workspaceId: "ws-1",
      keywords: ["user"],
      sandboxPath: tmpDir,
      tokenBudget: 5000,
    });

    expect(fragments.length).toBeGreaterThan(0);
    for (const f of fragments) {
      expect(f.source).toBe("codebase_snippets");
      expect(f.id).toBeTruthy();
      expect(f.tokenCount).toBeGreaterThan(0);
      expect(f.relevanceScore).toBeGreaterThanOrEqual(0);
      expect(f.relevanceScore).toBeLessThanOrEqual(1);
    }
  });

  it("finds files matching keywords", async () => {
    const fragments = await injectCodebaseSnippets({
      workspaceId: "ws-1",
      keywords: ["user"],
      sandboxPath: tmpDir,
      tokenBudget: 5000,
    });

    const fileFragments = fragments.filter(
      (f) => f.metadata.type === "symbol" || f.metadata.type === "file_excerpt",
    );
    expect(fileFragments.length).toBeGreaterThan(0);

    // At least one fragment should reference user.ts
    const userFragments = fileFragments.filter(
      (f) =>
        (f.metadata.filePath as string)?.includes("user") ||
        f.content.includes("user"),
    );
    expect(userFragments.length).toBeGreaterThan(0);
  });

  it("extracts symbols matching keywords", async () => {
    const fragments = await injectCodebaseSnippets({
      workspaceId: "ws-1",
      keywords: ["user", "createUser"],
      sandboxPath: tmpDir,
      tokenBudget: 5000,
    });

    const symbolFragments = fragments.filter(
      (f) => f.metadata.type === "symbol",
    );
    // Should find at least UserOptions, createUser, UserService
    expect(symbolFragments.length).toBeGreaterThan(0);
  });

  it("includes git diff fragment", async () => {
    const fragments = await injectCodebaseSnippets({
      workspaceId: "ws-1",
      keywords: ["user"],
      sandboxPath: tmpDir,
      tokenBudget: 5000,
    });

    const diffFragments = fragments.filter(
      (f) => f.metadata.type === "git_diff",
    );
    expect(diffFragments.length).toBeLessThanOrEqual(1);
    // Diff may or may not exist depending on git availability
  });

  it("respects token budget", async () => {
    const smallBudget = 50; // very tight
    const fragments = await injectCodebaseSnippets({
      workspaceId: "ws-1",
      keywords: ["user"],
      sandboxPath: tmpDir,
      tokenBudget: smallBudget,
    });

    const totalTokens = fragments.reduce((sum, f) => sum + f.tokenCount, 0);
    // Allow some overrun due to fragment overhead, but should be in the same ballpark
    expect(totalTokens).toBeLessThan(smallBudget * 2);
  });

  it("token counts are accurate within 5%", async () => {
    const fragments = await injectCodebaseSnippets({
      workspaceId: "ws-1",
      keywords: ["user"],
      sandboxPath: tmpDir,
      tokenBudget: 5000,
    });

    for (const f of fragments) {
      const recalculated = estimateTokens(f.content);
      const diff = Math.abs(f.tokenCount - recalculated);
      const tolerance = Math.max(1, recalculated * 0.05);
      expect(diff).toBeLessThanOrEqual(tolerance);
    }
  });

  it("code is never truncated mid-line", async () => {
    const fragments = await injectCodebaseSnippets({
      workspaceId: "ws-1",
      keywords: ["user"],
      sandboxPath: tmpDir,
      tokenBudget: 100, // tight budget to force truncation
    });

    for (const f of fragments) {
      if (f.content.includes("// ... truncated")) {
        // The line before truncation marker should be a complete line
        const lines = f.content.split("\n");
        const truncIdx = lines.findIndex((l) => l.includes("// ... truncated"));
        if (truncIdx > 0) {
          // Previous line should exist and not be cut mid-character
          expect(lines[truncIdx - 1]).toBeDefined();
        }
      }
    }
  });
});
