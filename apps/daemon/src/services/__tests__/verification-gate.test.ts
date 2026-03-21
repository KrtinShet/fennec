import { describe, it, expect, vi, beforeEach } from "vitest";
import { VerificationGate, type VerificationTarget } from "../verification-gate.js";

// ── Mock child_process ─────────────────────────────────

vi.mock("node:child_process", () => {
  const execFileMock = vi.fn();
  return { execFile: execFileMock };
});

import { execFile } from "node:child_process";

// Helper to get the mock function
function getMock() {
  return execFile as unknown as ReturnType<typeof vi.fn>;
}

// Helper to set up execFile mock to call the callback
function mockExecFile(responses: Array<{ stdout?: string; stderr?: string; error?: Error | null }>) {
  const mock = getMock();
  let callIndex = 0;

  mock.mockImplementation((_cmd: string, _args: string[], _opts: unknown, callback?: unknown) => {
    const response = responses[callIndex] ?? { stdout: "", stderr: "" };
    callIndex++;

    // promisify calls execFile which returns via callback
    // But since we mocked it, we need to handle the promisify pattern
    // execFile with callback: (err, stdout, stderr) => ...
    if (typeof callback === "function") {
      if (response.error) {
        (callback as (err: Error) => void)(response.error);
      } else {
        (callback as (err: null, result: { stdout: string; stderr: string }) => void)(
          null,
          { stdout: response.stdout ?? "", stderr: response.stderr ?? "" },
        );
      }
    }

    return {} as never;
  });
}

// ── Helpers ────────────────────────────────────────────

function makeTarget(overrides?: Partial<VerificationTarget>): VerificationTarget {
  return {
    projectPath: "/tmp/project",
    affectedPackages: ["@fennec/core"],
    ...overrides,
  };
}

// ── Tests ──────────────────────────────────────────────

describe("VerificationGate", () => {
  let gate: VerificationGate;

  beforeEach(() => {
    vi.clearAllMocks();
    gate = new VerificationGate({
      maxAutoFixRetries: 2,
      commandTimeout: 5000,
    });
  });

  // ── buildFilterArgs ────────────────────────────────

  describe("runBuild", () => {
    it("runs pnpm exec turbo run build with filter args", async () => {
      mockExecFile([{ stdout: "Build successful" }]);

      const result = await gate.runBuild(makeTarget());

      expect(result.name).toBe("build");
      expect(result.passed).toBe(true);
      expect(result.output).toContain("Build successful");
      expect(result.autoFixable).toBe(false);

      const mock = getMock();
      const call = mock.mock.calls[0] as [string, string[], Record<string, unknown>];
      expect(call[0]).toBe("pnpm");
      expect(call[1]).toEqual(["exec", "turbo", "run", "build", "--filter", "@fennec/core"]);
    });

    it("returns failed check on build error", async () => {
      const error = new Error("Build failed") as Error & { stdout?: string; stderr?: string };
      error.stdout = "some output";
      error.stderr = "error details";
      mockExecFile([{ error }]);

      const result = await gate.runBuild(makeTarget());

      expect(result.passed).toBe(false);
      expect(result.output).toBeTruthy();
    });
  });

  describe("runTests", () => {
    it("runs pnpm test with filter args", async () => {
      mockExecFile([{ stdout: "Tests passed" }]);

      const result = await gate.runTests(makeTarget());

      expect(result.name).toBe("test");
      expect(result.passed).toBe(true);

      const mock = getMock();
      const call = mock.mock.calls[0] as [string, string[], Record<string, unknown>];
      expect(call[0]).toBe("pnpm");
      expect(call[1]).toEqual(["test", "--filter", "@fennec/core"]);
    });
  });

  describe("runLint", () => {
    it("marks lint as auto-fixable", async () => {
      mockExecFile([{ stdout: "" }]);

      const result = await gate.runLint(makeTarget());

      expect(result.name).toBe("lint");
      expect(result.autoFixable).toBe(true);
    });
  });

  describe("runTypecheck", () => {
    it("runs pnpm typecheck with filter args", async () => {
      mockExecFile([{ stdout: "No errors" }]);

      const result = await gate.runTypecheck(makeTarget());

      expect(result.name).toBe("typecheck");
      expect(result.passed).toBe(true);
    });
  });

  // ── verify flow ────────────────────────────────────

  describe("verify", () => {
    it("passes when all checks succeed", async () => {
      // build, test, lint, typecheck — all pass
      mockExecFile([
        { stdout: "build ok" },
        { stdout: "test ok" },
        { stdout: "lint ok" },
        { stdout: "typecheck ok" },
      ]);

      const result = await gate.verify(makeTarget());

      expect(result.passed).toBe(true);
      expect(result.checks).toHaveLength(4);
      expect(result.autoFixAttempts).toBe(0);
      expect(result.checks.map((c) => c.name)).toEqual(["build", "test", "lint", "typecheck"]);
    });

    it("skips tests when build fails", async () => {
      const buildError = new Error("Build failed") as Error & { stdout?: string; stderr?: string };
      // build fails (even after retries), lint ok, typecheck ok
      mockExecFile([
        { error: buildError },  // build attempt 1
        { error: buildError },  // build retry 1
        { error: buildError },  // build retry 2
        { stdout: "lint ok" },
        { stdout: "typecheck ok" },
      ]);

      const result = await gate.verify(makeTarget());

      expect(result.passed).toBe(false);
      // Should have build + lint + typecheck (no test since build failed)
      const checkNames = result.checks.map((c) => c.name);
      expect(checkNames).toContain("build");
      expect(checkNames).toContain("lint");
      expect(checkNames).toContain("typecheck");
      expect(checkNames).not.toContain("test");
    });

    it("retries build up to maxAutoFixRetries times", async () => {
      const buildError = new Error("Build failed") as Error & { stdout?: string; stderr?: string };
      // build fails, retry 1 succeeds
      mockExecFile([
        { error: buildError },  // build attempt 1
        { stdout: "build ok" }, // build retry 1 succeeds
        { stdout: "test ok" },
        { stdout: "lint ok" },
        { stdout: "typecheck ok" },
      ]);

      const result = await gate.verify(makeTarget());

      expect(result.passed).toBe(true);
      expect(result.autoFixAttempts).toBeGreaterThanOrEqual(1);
    });

    it("handles empty affectedPackages", async () => {
      mockExecFile([
        { stdout: "build ok" },
        { stdout: "test ok" },
        { stdout: "lint ok" },
        { stdout: "typecheck ok" },
      ]);

      const result = await gate.verify(makeTarget({ affectedPackages: [] }));

      expect(result.passed).toBe(true);

      // Build command should not have --filter args
      const mock = getMock();
      const firstCall = mock.mock.calls[0] as [string, string[], Record<string, unknown>];
      expect(firstCall[1]).toEqual(["exec", "turbo", "run", "build"]);
    });

    it("adds @fennec/ prefix to packages without it", async () => {
      mockExecFile([
        { stdout: "build ok" },
        { stdout: "test ok" },
        { stdout: "lint ok" },
        { stdout: "typecheck ok" },
      ]);

      await gate.verify(makeTarget({ affectedPackages: ["core", "daemon"] }));

      const mock = getMock();
      const firstCall = mock.mock.calls[0] as [string, string[], Record<string, unknown>];
      expect(firstCall[1]).toEqual([
        "exec", "turbo", "run", "build",
        "--filter", "@fennec/core",
        "--filter", "@fennec/daemon",
      ]);
    });
  });

  // ── Output truncation ─────────────────────────────

  describe("output truncation", () => {
    it("truncates long output", async () => {
      const longOutput = "x".repeat(10000);
      mockExecFile([{ stdout: longOutput }]);

      const result = await gate.runBuild(makeTarget());

      expect(result.output.length).toBeLessThanOrEqual(5004); // "..." prefix + 5000 chars
    });

    it("does not truncate short output", async () => {
      mockExecFile([{ stdout: "short" }]);

      const result = await gate.runBuild(makeTarget());

      expect(result.output).toBe("short");
    });
  });
});
