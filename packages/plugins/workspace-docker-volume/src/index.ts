import { execFile } from "node:child_process";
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
  name: "docker-volume",
  slot: "workspace",
  version: "0.1.0",
};

interface DockerVolumeWorkspaceConfig {
  dockerBin?: string;
  cloneImage?: string;
}

function createDockerVolumePlugin(
  config: unknown,
): WorkspacePlugin {
  const cfg = (config ?? {}) as DockerVolumeWorkspaceConfig;
  const dockerBin = cfg.dockerBin ?? "docker";
  const cloneImage = cfg.cloneImage ?? "alpine/git";

  async function docker(args: string[]): Promise<{ stdout: string; stderr: string }> {
    try {
      return await execFileAsync(dockerBin, args);
    } catch (err: unknown) {
      const e = err as Error & { stderr?: string };
      throw new Error(
        `docker ${args.join(" ")} failed: ${e.stderr?.trim() ?? e.message}`,
      );
    }
  }

  return {
    async create(wsConfig: WorkspaceConfig): Promise<WorkspaceHandle> {
      const { repoPath, taskId, baseBranch } = wsConfig;
      const volumeName = `fennec-${taskId}`;
      const branch = `fennec/${taskId}`;
      const base = baseBranch ?? "HEAD";

      await docker(["volume", "create", volumeName]);

      await docker([
        "run", "--rm",
        "-v", `${volumeName}:/workspace`,
        "-v", `${repoPath}:/source:ro`,
        cloneImage, "sh", "-c",
        `cd /workspace && git clone --branch ${base} /source . && git checkout -b ${branch}`,
      ]);

      return { taskId, path: volumeName, branch };
    },

    async cleanup(handle: WorkspaceHandle): Promise<void> {
      await docker(["volume", "rm", handle.path]);
    },

    getPath(handle: WorkspaceHandle): string {
      return handle.path;
    },
  };
}

const plugin: PluginModule<WorkspacePlugin> = {
  manifest,
  create: createDockerVolumePlugin,
};

export default plugin;
export { createDockerVolumePlugin as create };
