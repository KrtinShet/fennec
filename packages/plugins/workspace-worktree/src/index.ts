import { execFile } from "node:child_process";
import { rm } from "node:fs/promises";
import { resolve } from "node:path";
import { promisify } from "node:util";
import type {
  PluginManifest,
  PluginModule,
  WorkspaceConfig,
  WorkspaceHandle,
  WorkspacePlugin,
} from "@fennec/core";
import { type PluginLogger, noopLogger } from "@fennec/shared";

const execFileAsync = promisify(execFile);

// Re-export logger type for consumers
export type { PluginLogger } from "@fennec/shared";

export interface WorktreePluginConfig {
  /** Optional structured logger. Defaults to noop (silent). */
  log?: PluginLogger;
}

export const manifest: PluginManifest = {
  name: "worktree",
  slot: "workspace",
  version: "0.1.0",
};

async function git(
  cwd: string,
  args: string[],
  log: PluginLogger,
): Promise<{ stdout: string; stderr: string }> {
  log.debug({ cwd, args }, "executing git command");
  try {
    const result = await execFileAsync("git", args, { cwd });
    return result;
  } catch (err: unknown) {
    const e = err as Error & { stderr?: string; code?: number };
    const errorMsg = `git ${args.join(" ")} failed: ${e.stderr?.trim() ?? e.message}`;
    log.error({ cwd, args, error: e.stderr?.trim() ?? e.message }, "git command failed");
    throw new Error(errorMsg);
  }
}

async function isGitRepo(path: string, log: PluginLogger): Promise<boolean> {
  try {
    await git(path, ["rev-parse", "--git-dir"], log);
    return true;
  } catch {
    return false;
  }
}

function worktreePath(repoPath: string, taskId: string): string {
  return resolve(repoPath, ".worktrees", taskId);
}

function branchName(taskId: string): string {
  return `fennec/${taskId}`;
}

function createWorktreePlugin(config: unknown): WorkspacePlugin {
  const opts = (config ?? {}) as WorktreePluginConfig;
  const log = opts.log ?? noopLogger;

  return {
    async create(wsConfig: WorkspaceConfig): Promise<WorkspaceHandle> {
      const { repoPath, taskId, baseBranch } = wsConfig;

      log.info({ repoPath, taskId, baseBranch }, "creating worktree workspace");

      if (!(await isGitRepo(repoPath, log))) {
        log.error({ repoPath }, "path is not a git repository");
        throw new Error(`Not a git repository: ${repoPath}`);
      }

      const branch = branchName(taskId);
      const wtPath = worktreePath(repoPath, taskId);

      // Determine the base commit for the new branch
      const base = baseBranch ?? "HEAD";

      log.debug({ branch, worktreePath: wtPath, base }, "creating git worktree with new branch");

      try {
        await git(repoPath, [
          "worktree",
          "add",
          "-b",
          branch,
          wtPath,
          base,
        ], log);
      } catch (err: unknown) {
        const msg = (err as Error).message;
        if (msg.includes("already exists")) {
          log.warn({ branch, taskId }, "branch or worktree already exists");
          throw new Error(
            `Branch '${branch}' or worktree path already exists for task ${taskId}`,
          );
        }
        throw err;
      }

      log.info({ taskId, worktreePath: wtPath, branch }, "worktree created successfully");
      return { taskId, path: wtPath, branch };
    },

    async cleanup(handle: WorkspaceHandle): Promise<void> {
      log.info({ taskId: handle.taskId, worktreePath: handle.path, branch: handle.branch }, "cleaning up worktree");

      // Find the main repo path from the worktree
      let mainWorktree: string;
      try {
        const { stdout } = await git(handle.path, [
          "rev-parse",
          "--path-format=absolute",
          "--git-common-dir",
        ], log);
        // git-common-dir returns the .git dir of the main worktree
        mainWorktree = resolve(stdout.trim(), "..");
      } catch {
        // Fallback: derive from the worktree path convention
        mainWorktree = resolve(handle.path, "../..");
        log.debug({ mainWorktree }, "using fallback path for main worktree");
      }

      // Remove the worktree
      try {
        log.debug({ mainWorktree, worktreePath: handle.path }, "removing worktree via git");
        await git(mainWorktree, [
          "worktree",
          "remove",
          "--force",
          handle.path,
        ], log);
      } catch {
        // If git worktree remove fails, clean up manually
        log.warn({ worktreePath: handle.path }, "git worktree remove failed, falling back to manual cleanup");
        await rm(handle.path, { recursive: true, force: true });
        await git(mainWorktree, ["worktree", "prune"], log);
      }

      // Delete the branch (best-effort)
      try {
        log.debug({ branch: handle.branch }, "deleting worktree branch");
        await git(mainWorktree, ["branch", "-D", handle.branch], log);
      } catch {
        // Branch may have been merged or already deleted
        log.debug({ branch: handle.branch }, "branch delete skipped (already merged or deleted)");
      }

      log.info({ taskId: handle.taskId }, "worktree cleanup complete");
    },

    getPath(handle: WorkspaceHandle): string {
      return handle.path;
    },
  };
}

const plugin: PluginModule<WorkspacePlugin> = {
  manifest,
  create: createWorktreePlugin,
};

export default plugin;
export { createWorktreePlugin as create };
