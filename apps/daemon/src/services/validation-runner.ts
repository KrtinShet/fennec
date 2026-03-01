/**
 * ValidationRunner — merges milestone task branches and runs build/test validation.
 *
 * At milestone boundaries, the runner creates a temporary worktree, merges all
 * completed task branches, runs the project's build and test commands, and
 * reports whether the combined work passes validation.
 */

import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { rm, access } from "node:fs/promises";
import pino from "pino";
import type { Logger } from "../logger.js";

const execFileAsync = promisify(execFile);

// ── Types ────────────────────────────────────────────────

export interface ValidationResult {
  passed: boolean;
  buildOutput?: string;
  testOutput?: string;
  errors: string[];
  warnings: string[];
  mergeConflicts?: string[];
  duration: number; // ms
}

export interface ProjectStoreLike {
  getProject(id: string): Promise<{
    id: string;
    repoPath: string;
    config: Record<string, unknown> | null;
  } | null>;
}

export interface MissionStoreLike {
  get(id: string): Promise<{
    id: string;
    projectId: string;
  } | null>;
  getMilestones(missionId: string): Promise<Array<{
    id: string;
    index: number;
    taskIds: string[] | null;
    status: string;
  }>>;
}

export interface ValidationRunnerDeps {
  projectStore: ProjectStoreLike;
  missionStore: MissionStoreLike;
  buildTimeout?: number;  // ms, default 10 * 60 * 1000
  testTimeout?: number;   // ms, default 10 * 60 * 1000
  log?: Logger;
}

// ── ValidationRunner ─────────────────────────────────────

export class ValidationRunner {
  private buildTimeout: number;
  private testTimeout: number;
  private log: Logger;

  constructor(private deps: ValidationRunnerDeps) {
    this.buildTimeout = deps.buildTimeout ?? 10 * 60 * 1000;
    this.testTimeout = deps.testTimeout ?? 10 * 60 * 1000;
    this.log = deps.log ?? pino({ name: "validation-runner", level: "info" });
  }

  // ── Main entry point ───────────────────────────────────

  async validate(missionId: string, milestoneIndex: number): Promise<ValidationResult> {
    const start = Date.now();
    const errors: string[] = [];
    const warnings: string[] = [];

    this.log.info({ missionId, milestoneIndex }, "Starting milestone validation");

    // 1. Get mission and project
    const mission = await this.deps.missionStore.get(missionId);
    if (!mission) {
      this.log.error({ missionId }, "Mission not found");
      return { passed: false, errors: ["Mission not found"], warnings, duration: Date.now() - start };
    }

    const project = await this.deps.projectStore.getProject(mission.projectId);
    if (!project) {
      this.log.error({ missionId, projectId: mission.projectId }, "Project not found");
      return { passed: false, errors: ["Project not found"], warnings, duration: Date.now() - start };
    }

    const milestones = await this.deps.missionStore.getMilestones(missionId);
    const milestone = milestones.find(m => m.index === milestoneIndex);
    if (!milestone) {
      this.log.error({ missionId, milestoneIndex, totalMilestones: milestones.length }, "Milestone not found");
      return { passed: false, errors: [`Milestone ${milestoneIndex} not found`], warnings, duration: Date.now() - start };
    }

    const taskIds = milestone.taskIds ?? [];
    if (taskIds.length === 0) {
      this.log.warn({ missionId, milestoneIndex }, "No tasks in milestone — auto-passing");
      return { passed: true, errors, warnings: ["No tasks in milestone"], duration: Date.now() - start };
    }

    this.log.info(
      { missionId, milestoneIndex, taskCount: taskIds.length, taskBranches: taskIds.map((id) => `fennec/${id}`) },
      "Preparing to merge and validate task branches",
    );

    // 2. Detect base branch
    const baseBranch = await this.detectBaseBranch(project.repoPath);
    this.log.debug({ baseBranch, repoPath: project.repoPath }, "Detected base branch");

    // 3. Create validation worktree
    const worktreeName = `validation-${missionId.slice(0, 8)}-ms${milestoneIndex}`;
    const worktreePath = `${project.repoPath}/.git/fennec-validation/${worktreeName}`;

    try {
      // Create worktree from base branch
      this.log.info({ worktreePath, baseBranch }, "Creating validation worktree");
      await this.exec(project.repoPath, "git", ["worktree", "add", worktreePath, baseBranch]);
      this.log.debug({ worktreePath }, "Validation worktree created");
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.log.error({ err, worktreePath, baseBranch }, "Failed to create validation worktree");
      return { passed: false, errors: [`Failed to create validation worktree: ${msg}`], warnings, duration: Date.now() - start };
    }

    try {
      // 4. Merge task branches
      this.log.info({ taskCount: taskIds.length }, "Merging task branches into validation worktree");
      const mergeResult = await this.mergeTaskBranches(worktreePath, taskIds);
      if (mergeResult.conflicts.length > 0) {
        this.log.error(
          { conflictCount: mergeResult.conflicts.length, conflicts: mergeResult.conflicts },
          "Merge conflicts detected — validation failed",
        );
        return {
          passed: false,
          errors: ["Merge conflicts detected"],
          warnings,
          mergeConflicts: mergeResult.conflicts,
          duration: Date.now() - start,
        };
      }
      if (mergeResult.warnings.length > 0) {
        warnings.push(...mergeResult.warnings);
        this.log.warn({ mergeWarnings: mergeResult.warnings }, "Branch merge completed with warnings");
      } else {
        this.log.info("All task branches merged successfully");
      }

      // 5. Run build command
      const buildCmd = this.getBuildCommand(project.config);
      let buildOutput: string | undefined;
      if (buildCmd) {
        this.log.info({ command: buildCmd, timeout: this.buildTimeout }, "Running build command");
        const buildStart = Date.now();
        const buildResult = await this.runCommand(worktreePath, buildCmd, this.buildTimeout);
        const buildDuration = Date.now() - buildStart;
        buildOutput = buildResult.output;
        if (!buildResult.success) {
          this.log.error(
            { command: buildCmd, duration: buildDuration, outputLength: buildResult.output.length },
            "Build failed",
          );
          errors.push(`Build failed: ${buildResult.output.slice(-500)}`);
          return { passed: false, buildOutput, errors, warnings, duration: Date.now() - start };
        }
        this.log.info(
          { command: buildCmd, duration: buildDuration, outputLength: buildResult.output.length },
          "Build passed",
        );
      } else {
        this.log.debug("No build command configured — skipping");
      }

      // 6. Run test command
      const testCmd = this.getTestCommand(project.config);
      let testOutput: string | undefined;
      if (testCmd) {
        this.log.info({ command: testCmd, timeout: this.testTimeout }, "Running test command");
        const testStart = Date.now();
        const testResult = await this.runCommand(worktreePath, testCmd, this.testTimeout);
        const testDuration = Date.now() - testStart;
        testOutput = testResult.output;
        if (!testResult.success) {
          this.log.error(
            { command: testCmd, duration: testDuration, outputLength: testResult.output.length },
            "Tests failed",
          );
          errors.push(`Tests failed: ${testResult.output.slice(-500)}`);
          return { passed: false, buildOutput, testOutput, errors, warnings, duration: Date.now() - start };
        }
        this.log.info(
          { command: testCmd, duration: testDuration, outputLength: testResult.output.length },
          "Tests passed",
        );
      } else {
        this.log.debug("No test command configured — skipping");
      }

      // If no build or test commands, warn but pass
      if (!buildCmd && !testCmd) {
        this.log.warn("No build or test commands configured — validation auto-passed");
        warnings.push("No build or test commands configured — validation auto-passed");
      }

      const duration = Date.now() - start;
      const passed = errors.length === 0;
      this.log.info(
        { missionId, milestoneIndex, passed, errorCount: errors.length, warningCount: warnings.length, duration },
        "Validation complete",
      );

      return {
        passed,
        buildOutput,
        testOutput,
        errors,
        warnings,
        duration,
      };
    } finally {
      // 7. Cleanup worktree
      this.log.info({ worktreePath }, "Cleaning up validation worktree");
      await this.cleanupWorktree(project.repoPath, worktreePath);
      this.log.debug({ worktreePath }, "Validation worktree removed");
    }
  }

  // ── Merge task branches ────────────────────────────────

  private async mergeTaskBranches(
    worktreePath: string,
    taskIds: string[],
  ): Promise<{ conflicts: string[]; warnings: string[] }> {
    const conflicts: string[] = [];
    const warnings: string[] = [];

    for (const taskId of taskIds) {
      // Convention: task branches are named `fennec/<taskId>`
      const branchName = `fennec/${taskId}`;

      try {
        // Check if branch exists
        await this.exec(worktreePath, "git", ["rev-parse", "--verify", branchName]);
      } catch {
        this.log.warn({ branchName, taskId }, "Task branch not found — skipping");
        warnings.push(`Branch ${branchName} not found — skipping`);
        continue;
      }

      try {
        this.log.debug({ branchName }, "Merging task branch");
        await this.exec(worktreePath, "git", ["merge", "--no-edit", branchName]);
        this.log.info({ branchName }, "Task branch merged successfully");
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes("CONFLICT") || msg.includes("Merge conflict")) {
          this.log.error({ branchName, error: msg }, "Merge conflict detected");
          conflicts.push(`Conflict merging ${branchName}: ${msg}`);
          // Abort the merge to leave worktree clean for cleanup
          try {
            await this.exec(worktreePath, "git", ["merge", "--abort"]);
          } catch {
            // Ignore abort failure
          }
          break; // Stop merging on first conflict
        }
        this.log.warn({ branchName, error: msg }, "Merge issue (non-conflict)");
        warnings.push(`Merge issue with ${branchName}: ${msg}`);
      }
    }

    return { conflicts, warnings };
  }

  // ── Helpers ────────────────────────────────────────────

  private async detectBaseBranch(repoPath: string): Promise<string> {
    try {
      const { stdout } = await this.exec(repoPath, "git", ["symbolic-ref", "refs/remotes/origin/HEAD"]);
      const branch = stdout.trim().replace("refs/remotes/origin/", "");
      this.log.debug({ branch, repoPath }, "Detected base branch from origin/HEAD");
      return branch;
    } catch {
      // Fallback: try main, then master
      try {
        await this.exec(repoPath, "git", ["rev-parse", "--verify", "main"]);
        this.log.debug({ repoPath }, "Falling back to 'main' as base branch");
        return "main";
      } catch {
        this.log.debug({ repoPath }, "Falling back to 'master' as base branch");
        return "master";
      }
    }
  }

  private getBuildCommand(config: Record<string, unknown> | null): string | null {
    if (!config) return null;
    const cmd = config["buildCommand"];
    return typeof cmd === "string" ? cmd : null;
  }

  private getTestCommand(config: Record<string, unknown> | null): string | null {
    if (!config) return null;
    const cmd = config["testCommand"];
    return typeof cmd === "string" ? cmd : null;
  }

  private async runCommand(
    cwd: string,
    command: string,
    timeout: number,
  ): Promise<{ success: boolean; output: string }> {
    try {
      // Split command into parts for execFile
      const parts = command.split(/\s+/);
      const cmd = parts[0]!;
      const args = parts.slice(1);

      const { stdout, stderr } = await execFileAsync(cmd, args, {
        cwd,
        timeout,
        maxBuffer: 10 * 1024 * 1024, // 10MB
        env: { ...process.env },
      });

      return { success: true, output: stdout + (stderr ? `\nSTDERR:\n${stderr}` : "") };
    } catch (err) {
      const output = err instanceof Error ? err.message : String(err);
      // Check if it's an ExecFileException with stdout/stderr
      const execErr = err as { stdout?: string; stderr?: string };
      const fullOutput = [execErr.stdout, execErr.stderr, output].filter(Boolean).join("\n");
      return { success: false, output: fullOutput };
    }
  }

  private async exec(
    cwd: string,
    command: string,
    args: string[],
  ): Promise<{ stdout: string; stderr: string }> {
    return execFileAsync(command, args, {
      cwd,
      timeout: 30_000,
      maxBuffer: 5 * 1024 * 1024,
    });
  }

  private async cleanupWorktree(repoPath: string, worktreePath: string): Promise<void> {
    try {
      // Check if worktree exists before trying to remove
      await access(worktreePath);
      await this.exec(repoPath, "git", ["worktree", "remove", "--force", worktreePath]);
      this.log.debug({ worktreePath }, "Worktree removed via git worktree remove");
    } catch {
      // Try manual cleanup if git worktree remove fails
      this.log.debug({ worktreePath }, "git worktree remove failed — attempting manual cleanup");
      try {
        await rm(worktreePath, { recursive: true, force: true });
        // Prune worktree references
        await this.exec(repoPath, "git", ["worktree", "prune"]);
        this.log.debug({ worktreePath }, "Manual worktree cleanup succeeded");
      } catch (cleanupErr) {
        this.log.warn({ err: cleanupErr, worktreePath }, "Best-effort worktree cleanup failed");
      }
    }
  }
}
