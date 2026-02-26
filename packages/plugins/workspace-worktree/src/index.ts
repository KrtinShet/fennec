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

const execFileAsync = promisify(execFile);

export const manifest: PluginManifest = {
  name: "worktree",
  slot: "workspace",
  version: "0.1.0",
};

async function git(
  cwd: string,
  args: string[],
): Promise<{ stdout: string; stderr: string }> {
  try {
    return await execFileAsync("git", args, { cwd });
  } catch (err: unknown) {
    const e = err as Error & { stderr?: string; code?: number };
    throw new Error(
      `git ${args.join(" ")} failed: ${e.stderr?.trim() ?? e.message}`,
    );
  }
}

async function isGitRepo(path: string): Promise<boolean> {
  try {
    await git(path, ["rev-parse", "--git-dir"]);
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

function createWorktreePlugin(_config: unknown): WorkspacePlugin {
  return {
    async create(config: WorkspaceConfig): Promise<WorkspaceHandle> {
      const { repoPath, taskId, baseBranch } = config;

      if (!(await isGitRepo(repoPath))) {
        throw new Error(`Not a git repository: ${repoPath}`);
      }

      const branch = branchName(taskId);
      const wtPath = worktreePath(repoPath, taskId);

      // Determine the base commit for the new branch
      const base = baseBranch ?? "HEAD";

      try {
        await git(repoPath, [
          "worktree",
          "add",
          "-b",
          branch,
          wtPath,
          base,
        ]);
      } catch (err: unknown) {
        const msg = (err as Error).message;
        if (msg.includes("already exists")) {
          throw new Error(
            `Branch '${branch}' or worktree path already exists for task ${taskId}`,
          );
        }
        throw err;
      }

      return { taskId, path: wtPath, branch };
    },

    async cleanup(handle: WorkspaceHandle): Promise<void> {
      // Find the main repo path from the worktree
      let mainWorktree: string;
      try {
        const { stdout } = await git(handle.path, [
          "rev-parse",
          "--path-format=absolute",
          "--git-common-dir",
        ]);
        // git-common-dir returns the .git dir of the main worktree
        mainWorktree = resolve(stdout.trim(), "..");
      } catch {
        // Fallback: derive from the worktree path convention
        mainWorktree = resolve(handle.path, "../..");
      }

      // Remove the worktree
      try {
        await git(mainWorktree, [
          "worktree",
          "remove",
          "--force",
          handle.path,
        ]);
      } catch {
        // If git worktree remove fails, clean up manually
        await rm(handle.path, { recursive: true, force: true });
        await git(mainWorktree, ["worktree", "prune"]);
      }

      // Delete the branch (best-effort)
      try {
        await git(mainWorktree, ["branch", "-D", handle.branch]);
      } catch {
        // Branch may have been merged or already deleted
      }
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
