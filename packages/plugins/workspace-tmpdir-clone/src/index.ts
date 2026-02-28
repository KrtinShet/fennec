import { execFile } from "node:child_process";
import { rm, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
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
  name: "tmpdir-clone",
  slot: "workspace",
  version: "0.1.0",
};

interface TmpdirCloneWorkspaceConfig {
  baseDir?: string;
}

async function git(
  cwd: string,
  args: string[],
): Promise<{ stdout: string; stderr: string }> {
  try {
    return await execFileAsync("git", args, { cwd });
  } catch (err: unknown) {
    const e = err as Error & { stderr?: string };
    throw new Error(
      `git ${args.join(" ")} failed: ${e.stderr?.trim() ?? e.message}`,
    );
  }
}

function createTmpdirClonePlugin(
  config: unknown,
): WorkspacePlugin {
  const cfg = (config ?? {}) as TmpdirCloneWorkspaceConfig;
  const baseDir = cfg.baseDir ?? tmpdir();

  return {
    async create(wsConfig: WorkspaceConfig): Promise<WorkspaceHandle> {
      const { repoPath, taskId, baseBranch } = wsConfig;
      const tmpDir = join(baseDir, `fennec-${taskId}`);
      const branch = `fennec/${taskId}`;

      await mkdir(tmpDir, { recursive: true });

      if (baseBranch && baseBranch !== "HEAD") {
        await git(repoPath, ["clone", "--branch", baseBranch, repoPath, tmpDir]);
      } else {
        await git(repoPath, ["clone", repoPath, tmpDir]);
      }

      await git(tmpDir, ["checkout", "-b", branch]);

      return { taskId, path: tmpDir, branch };
    },

    async cleanup(handle: WorkspaceHandle): Promise<void> {
      await rm(handle.path, { recursive: true, force: true });
    },

    getPath(handle: WorkspaceHandle): string {
      return handle.path;
    },
  };
}

const plugin: PluginModule<WorkspacePlugin> = {
  manifest,
  create: createTmpdirClonePlugin,
};

export default plugin;
export { createTmpdirClonePlugin as create };
