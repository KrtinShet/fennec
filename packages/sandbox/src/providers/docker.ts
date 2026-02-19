import { execa, type ExecaError } from "execa";
import { nanoid } from "nanoid";
import type {
  CommandResult,
  CreateSandboxOptions,
  ISandboxProvider,
  ISandboxSession,
  RunCommandOptions,
  SandboxProvider,
} from "../types.js";

const DOCKER_IMAGE = "fennec-sandbox:latest";
const CONTAINER_PREFIX = "fennec-sandbox-";
const HOME_DIR = "/home/user";
const REPO_DIR = `${HOME_DIR}/repo`;

/** Docker-based sandbox provider for local development. */
export class DockerProvider implements ISandboxProvider {
  async getSandboxOrNull(sandboxId: string): Promise<ISandboxSession | null> {
    try {
      const { stdout } = await execa("docker", [
        "inspect",
        "--format",
        "{{.State.Running}}",
        sandboxId,
      ]);
      if (stdout.trim() === "true") {
        return new DockerSandboxSession(sandboxId);
      }
      // Container exists but stopped — try to start it
      await execa("docker", ["start", sandboxId]);
      return new DockerSandboxSession(sandboxId);
    } catch {
      return null;
    }
  }

  async getOrCreateSandbox(
    sandboxId: string | null,
    options: CreateSandboxOptions,
  ): Promise<ISandboxSession> {
    if (sandboxId) {
      const existing = await this.getSandboxOrNull(sandboxId);
      if (existing) return existing;
    }

    const id = sandboxId ?? `${CONTAINER_PREFIX}${nanoid(12)}`;
    const image = options.templateId ?? DOCKER_IMAGE;
    const envArgs = Object.entries(options.envVars ?? {}).flatMap(([k, v]) => [
      "-e",
      `${k}=${v}`,
    ]);

    await execa("docker", [
      "run",
      "-d",
      "--name",
      id,
      "--label",
      "fennec=true",
      "--memory",
      options.size === "large" ? "4g" : "2g",
      "--cpus",
      options.size === "large" ? "4" : "2",
      "--pids-limit",
      "256",
      "--security-opt",
      "no-new-privileges",
      "--read-only",
      "--tmpfs",
      "/tmp:rw,noexec,size=512m,mode=1777",
      "--tmpfs",
      "/run:rw,noexec,size=64m",
      "--tmpfs",
      "/home/user:rw,exec,size=4g,mode=1777",
      "-w",
      HOME_DIR,
      ...envArgs,
      image,
      "sleep",
      "infinity",
    ]);

    // Create repo directory
    await execa("docker", ["exec", id, "mkdir", "-p", REPO_DIR]);

    return new DockerSandboxSession(id);
  }

  async hibernateById(sandboxId: string): Promise<void> {
    await execa("docker", ["stop", sandboxId]);
  }

  async extendLife(_sandboxId: string): Promise<void> {
    // No-op for Docker — containers don't have timeouts
  }
}

/** Session wrapper around a running Docker container. */
export class DockerSandboxSession implements ISandboxSession {
  readonly sandboxProvider: SandboxProvider = "docker";
  readonly homeDir = HOME_DIR;
  readonly repoDir = REPO_DIR;

  constructor(readonly sandboxId: string) {}

  getExecEndpoint(): string {
    return this.sandboxId;
  }

  async runCommand(
    command: string,
    options?: RunCommandOptions,
  ): Promise<CommandResult> {
    const args = ["exec"];

    if (options?.cwd) {
      args.push("-w", options.cwd);
    }
    if (options?.envVars) {
      for (const [k, v] of Object.entries(options.envVars)) {
        args.push("-e", `${k}=${v}`);
      }
    }

    args.push(this.sandboxId, "bash", "-c", command);

    try {
      const result = await execa("docker", args, {
        timeout: options?.timeoutMs,
        reject: false,
      });
      return {
        exitCode: result.exitCode ?? 0,
        stdout: result.stdout,
        stderr: result.stderr,
      };
    } catch (err) {
      const error = err as ExecaError;
      return {
        exitCode: error.exitCode ?? 1,
        stdout: String(error.stdout ?? ""),
        stderr: String(error.stderr ?? error.message),
      };
    }
  }

  async runBackgroundCommand(
    command: string,
    options?: RunCommandOptions,
  ): Promise<void> {
    const args = ["exec", "-d"];

    if (options?.cwd) {
      args.push("-w", options.cwd);
    }
    if (options?.envVars) {
      for (const [k, v] of Object.entries(options.envVars)) {
        args.push("-e", `${k}=${v}`);
      }
    }

    args.push(this.sandboxId, "bash", "-c", command);
    await execa("docker", args);
  }

  async shutdown(): Promise<void> {
    await execa("docker", ["stop", this.sandboxId]);
    await execa("docker", ["rm", "-f", this.sandboxId]);
  }

  async hibernate(): Promise<void> {
    await execa("docker", ["stop", this.sandboxId]);
  }

  async readTextFile(path: string): Promise<string> {
    const { stdout } = await execa("docker", [
      "exec",
      this.sandboxId,
      "cat",
      path,
    ]);
    return stdout;
  }

  async writeTextFile(path: string, content: string): Promise<void> {
    await execa("docker", ["exec", this.sandboxId, "tee", path], {
      input: content,
      stdout: "ignore",
    });
  }

  async writeFile(path: string, content: Uint8Array): Promise<void> {
    // Write to temp file, then docker cp into container
    const { writeFile, unlink } = await import("node:fs/promises");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");

    const tmpPath = join(tmpdir(), `fennec-upload-${nanoid(8)}`);
    try {
      await writeFile(tmpPath, content);
      await execa("docker", ["cp", tmpPath, `${this.sandboxId}:${path}`]);
    } finally {
      await unlink(tmpPath).catch(() => {});
    }
  }
}
