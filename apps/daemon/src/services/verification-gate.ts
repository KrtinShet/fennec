/**
 * VerificationGate — post-task verification with auto-fix capability.
 *
 * Runs build, test, lint, and typecheck commands against a workspace after
 * a task completes. Auto-fixes lint issues when possible and retries builds
 * up to a configurable number of attempts.
 *
 * Uses child_process.execFile for command execution, capturing stdout/stderr
 * for diagnostic output.
 */

import { execFile } from "node:child_process";
import { promisify } from "node:util";
import pino from "pino";
import type { Logger } from "../logger.js";

const execFileAsync = promisify(execFile);

// ── Types ──────────────────────────────────────────────

export type CheckName = "build" | "test" | "lint" | "typecheck";

export interface VerificationCheck {
  name: CheckName;
  passed: boolean;
  output: string;
  duration: number;
  autoFixable: boolean;
  autoFixed: boolean;
}

export interface VerificationResult {
  passed: boolean;
  checks: VerificationCheck[];
  autoFixAttempts: number;
  duration: number;
}

export interface VerificationGateOptions {
  maxAutoFixRetries: number;
  commandTimeout?: number;   // ms, default 5 * 60 * 1000
  maxBuffer?: number;        // bytes, default 10MB
  log?: Logger;
}

export interface VerificationTarget {
  projectPath: string;
  affectedPackages: string[];
}

// ── VerificationGate ───────────────────────────────────

export class VerificationGate {
  private maxAutoFixRetries: number;
  private commandTimeout: number;
  private maxBuffer: number;
  private log: Logger;

  constructor(options: VerificationGateOptions) {
    this.maxAutoFixRetries = options.maxAutoFixRetries;
    this.commandTimeout = options.commandTimeout ?? 5 * 60 * 1000;
    this.maxBuffer = options.maxBuffer ?? 10 * 1024 * 1024;
    this.log = options.log ?? pino({ name: "verification-gate", level: "info" });
  }

  /**
   * Run all verification checks against a task result.
   * Order: build -> auto-fix build if needed -> test -> lint (auto-fixable) -> typecheck.
   */
  async verify(target: VerificationTarget): Promise<VerificationResult> {
    const start = Date.now();
    const checks: VerificationCheck[] = [];
    let autoFixAttempts = 0;

    this.log.info(
      { projectPath: target.projectPath, affectedPackages: target.affectedPackages },
      "Starting verification",
    );

    // 1. Build check
    let buildResult = await this.runBuild(target);
    checks.push(buildResult);

    // 2. If build failed, attempt auto-fix retries
    if (!buildResult.passed) {
      for (let attempt = 0; attempt < this.maxAutoFixRetries; attempt++) {
        autoFixAttempts++;
        this.log.info(
          { attempt: attempt + 1, maxRetries: this.maxAutoFixRetries },
          "Build failed, attempting auto-fix retry",
        );

        // Re-run build after potential auto-fix
        buildResult = await this.runBuild(target);
        // Replace the last build check with the new result
        checks[checks.length - 1] = buildResult;

        if (buildResult.passed) {
          this.log.info({ attempt: attempt + 1 }, "Build passed after auto-fix retry");
          break;
        }
      }
    }

    // 3. Test check (only run if build passed)
    if (buildResult.passed) {
      const testResult = await this.runTests(target);
      checks.push(testResult);
    }

    // 4. Lint check (auto-fixable)
    const lintResult = await this.runLint(target);
    checks.push(lintResult);

    if (!lintResult.passed && lintResult.autoFixable) {
      this.log.info("Lint failed, attempting auto-fix");
      await this.autoFixLint(target);
      autoFixAttempts++;

      // Re-run lint to check if auto-fix resolved the issues
      const lintRecheck = await this.runLint(target);
      if (lintRecheck.passed) {
        lintResult.autoFixed = true;
        lintResult.passed = true;
        lintResult.output = lintRecheck.output;
        this.log.info("Lint auto-fix succeeded");
      }
    }

    // 5. Typecheck
    const typecheckResult = await this.runTypecheck(target);
    checks.push(typecheckResult);

    const passed = checks.every((c) => c.passed || c.autoFixed);
    const duration = Date.now() - start;

    this.log.info(
      {
        passed,
        checkCount: checks.length,
        autoFixAttempts,
        duration,
        results: checks.map((c) => ({ name: c.name, passed: c.passed, autoFixed: c.autoFixed })),
      },
      "Verification complete",
    );

    return { passed, checks, autoFixAttempts, duration };
  }

  // ── Individual checks ────────────────────────────────

  async runBuild(target: VerificationTarget): Promise<VerificationCheck> {
    const start = Date.now();
    const filterArgs = this.buildFilterArgs(target.affectedPackages);
    const args = ["exec", "turbo", "run", "build", ...filterArgs];

    this.log.debug({ command: "pnpm", args }, "Running build check");

    const result = await this.runCommand(target.projectPath, "pnpm", args);

    return {
      name: "build",
      passed: result.success,
      output: this.truncateOutput(result.output),
      duration: Date.now() - start,
      autoFixable: false,
      autoFixed: false,
    };
  }

  async runTests(target: VerificationTarget): Promise<VerificationCheck> {
    const start = Date.now();
    const filterArgs = this.buildFilterArgs(target.affectedPackages);
    const args = ["test", ...filterArgs];

    this.log.debug({ command: "pnpm", args }, "Running test check");

    const result = await this.runCommand(target.projectPath, "pnpm", args);

    return {
      name: "test",
      passed: result.success,
      output: this.truncateOutput(result.output),
      duration: Date.now() - start,
      autoFixable: false,
      autoFixed: false,
    };
  }

  async runLint(target: VerificationTarget): Promise<VerificationCheck> {
    const start = Date.now();
    const filterArgs = this.buildFilterArgs(target.affectedPackages);
    const args = ["lint", ...filterArgs];

    this.log.debug({ command: "pnpm", args }, "Running lint check");

    const result = await this.runCommand(target.projectPath, "pnpm", args);

    return {
      name: "lint",
      passed: result.success,
      output: this.truncateOutput(result.output),
      duration: Date.now() - start,
      autoFixable: true, // Lint errors are potentially auto-fixable
      autoFixed: false,
    };
  }

  async runTypecheck(target: VerificationTarget): Promise<VerificationCheck> {
    const start = Date.now();
    const filterArgs = this.buildFilterArgs(target.affectedPackages);
    const args = ["typecheck", ...filterArgs];

    this.log.debug({ command: "pnpm", args }, "Running typecheck");

    const result = await this.runCommand(target.projectPath, "pnpm", args);

    return {
      name: "typecheck",
      passed: result.success,
      output: this.truncateOutput(result.output),
      duration: Date.now() - start,
      autoFixable: false,
      autoFixed: false,
    };
  }

  async autoFixLint(target: VerificationTarget): Promise<void> {
    const filterArgs = this.buildFilterArgs(target.affectedPackages);
    const args = ["lint", "--fix", ...filterArgs];

    this.log.debug({ command: "pnpm", args }, "Running lint auto-fix");

    await this.runCommand(target.projectPath, "pnpm", args);
  }

  // ── Helpers ──────────────────────────────────────────

  private buildFilterArgs(affectedPackages: string[]): string[] {
    if (affectedPackages.length === 0) return [];

    const args: string[] = [];
    for (const pkg of affectedPackages) {
      // Ensure package name has the @fennec/ prefix if not already present
      const pkgName = pkg.startsWith("@") ? pkg : `@fennec/${pkg}`;
      args.push("--filter", pkgName);
    }
    return args;
  }

  private async runCommand(
    cwd: string,
    command: string,
    args: string[],
  ): Promise<{ success: boolean; output: string }> {
    try {
      const { stdout, stderr } = await execFileAsync(command, args, {
        cwd,
        timeout: this.commandTimeout,
        maxBuffer: this.maxBuffer,
        env: { ...process.env },
      });

      return {
        success: true,
        output: stdout + (stderr ? `\nSTDERR:\n${stderr}` : ""),
      };
    } catch (err) {
      const output = err instanceof Error ? err.message : String(err);
      const execErr = err as { stdout?: string; stderr?: string };
      const fullOutput = [execErr.stdout, execErr.stderr, output]
        .filter(Boolean)
        .join("\n");
      return { success: false, output: fullOutput };
    }
  }

  private truncateOutput(output: string, maxLength = 5000): string {
    if (output.length <= maxLength) return output;
    return `...${output.slice(-maxLength)}`;
  }
}
