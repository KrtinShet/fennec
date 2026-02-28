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
}

// ── ValidationRunner ─────────────────────────────────────

export class ValidationRunner {
  private buildTimeout: number;
  private testTimeout: number;

  constructor(private deps: ValidationRunnerDeps) {
    this.buildTimeout = deps.buildTimeout ?? 10 * 60 * 1000;
    this.testTimeout = deps.testTimeout ?? 10 * 60 * 1000;
  }

  // ── Main entry point ───────────────────────────────────

  async validate(missionId: string, milestoneIndex: number): Promise<ValidationResult> {
    const start = Date.now();
    const errors: string[] = [];
    const warnings: string[] = [];

    // 1. Get mission and project
    const mission = await this.deps.missionStore.get(missionId);
    if (!mission) {
      return { passed: false, errors: ["Mission not found"], warnings, duration: Date.now() - start };
    }

    const project = await this.deps.projectStore.getProject(mission.projectId);
    if (!project) {
      return { passed: false, errors: ["Project not found"], warnings, duration: Date.now() - start };
    }

    const milestones = await this.deps.missionStore.getMilestones(missionId);
    const milestone = milestones.find(m => m.index === milestoneIndex);
    if (!milestone) {
      return { passed: false, errors: [`Milestone ${milestoneIndex} not found`], warnings, duration: Date.now() - start };
    }

    const taskIds = milestone.taskIds ?? [];
    if (taskIds.length === 0) {
      return { passed: true, errors, warnings: ["No tasks in milestone"], duration: Date.now() - start };
    }

    // 2. Detect base branch
    const baseBranch = await this.detectBaseBranch(project.repoPath);

    // 3. Create validation worktree
    const worktreeName = `validation-${missionId.slice(0, 8)}-ms${milestoneIndex}`;
    const worktreePath = `${project.repoPath}/.git/fennec-validation/${worktreeName}`;

    try {
      // Create worktree from base branch
      await this.exec(project.repoPath, "git", ["worktree", "add", worktreePath, baseBranch]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return { passed: false, errors: [`Failed to create validation worktree: ${msg}`], warnings, duration: Date.now() - start };
    }

    try {
      // 4. Merge task branches
      const mergeResult = await this.mergeTaskBranches(worktreePath, taskIds);
      if (mergeResult.conflicts.length > 0) {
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
      }

      // 5. Run build command
      const buildCmd = this.getBuildCommand(project.config);
      let buildOutput: string | undefined;
      if (buildCmd) {
        const buildResult = await this.runCommand(worktreePath, buildCmd, this.buildTimeout);
        buildOutput = buildResult.output;
        if (!buildResult.success) {
          errors.push(`Build failed: ${buildResult.output.slice(-500)}`);
          return { passed: false, buildOutput, errors, warnings, duration: Date.now() - start };
        }
      }

      // 6. Run test command
      const testCmd = this.getTestCommand(project.config);
      let testOutput: string | undefined;
      if (testCmd) {
        const testResult = await this.runCommand(worktreePath, testCmd, this.testTimeout);
        testOutput = testResult.output;
        if (!testResult.success) {
          errors.push(`Tests failed: ${testResult.output.slice(-500)}`);
          return { passed: false, buildOutput, testOutput, errors, warnings, duration: Date.now() - start };
        }
      }

      // If no build or test commands, warn but pass
      if (!buildCmd && !testCmd) {
        warnings.push("No build or test commands configured — validation auto-passed");
      }

      return {
        passed: errors.length === 0,
        buildOutput,
        testOutput,
        errors,
        warnings,
        duration: Date.now() - start,
      };
    } finally {
      // 7. Cleanup worktree
      await this.cleanupWorktree(project.repoPath, worktreePath);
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
        warnings.push(`Branch ${branchName} not found — skipping`);
        continue;
      }

      try {
        await this.exec(worktreePath, "git", ["merge", "--no-edit", branchName]);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes("CONFLICT") || msg.includes("Merge conflict")) {
          conflicts.push(`Conflict merging ${branchName}: ${msg}`);
          // Abort the merge to leave worktree clean for cleanup
          try {
            await this.exec(worktreePath, "git", ["merge", "--abort"]);
          } catch {
            // Ignore abort failure
          }
          break; // Stop merging on first conflict
        }
        warnings.push(`Merge issue with ${branchName}: ${msg}`);
      }
    }

    return { conflicts, warnings };
  }

  // ── Helpers ────────────────────────────────────────────

  private async detectBaseBranch(repoPath: string): Promise<string> {
    try {
      const { stdout } = await this.exec(repoPath, "git", ["symbolic-ref", "refs/remotes/origin/HEAD"]);
      return stdout.trim().replace("refs/remotes/origin/", "");
    } catch {
      // Fallback: try main, then master
      try {
        await this.exec(repoPath, "git", ["rev-parse", "--verify", "main"]);
        return "main";
      } catch {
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
    } catch {
      // Try manual cleanup if git worktree remove fails
      try {
        await rm(worktreePath, { recursive: true, force: true });
        // Prune worktree references
        await this.exec(repoPath, "git", ["worktree", "prune"]);
      } catch {
        // Best effort cleanup
      }
    }
  }
}
