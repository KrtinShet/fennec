import type {
  CommandResult,
  CreateSandboxOptions,
  ISandboxProvider,
  ISandboxSession,
  RunCommandOptions,
  SandboxProvider,
} from "../types.js";

const DEFAULT_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
const HOME_DIR = "/home/user";
const REPO_DIR = `${HOME_DIR}/repo`;

// ─── E2B SDK type stubs ─────────────────────────────────────────────────────
// Minimal interfaces for the E2B SDK methods we actually use. The SDK's public
// API varies between versions, so we only type the surface we depend on.

interface E2BCommandResult {
  exitCode?: number;
  stdout?: string;
  stderr?: string;
}

interface E2BCommandOptions {
  timeoutMs?: number;
  cwd?: string;
  envs?: Record<string, string>;
  background?: boolean;
}

interface E2BCommands {
  run(command: string, options?: E2BCommandOptions): Promise<E2BCommandResult>;
}

interface E2BFilesystem {
  read(path: string): Promise<string>;
  write(path: string, content: string | Uint8Array): Promise<void>;
  makeDir(path: string): Promise<void>;
}

interface E2BSandboxInstance {
  sandboxId: string;
  commands: E2BCommands;
  /** SDK v1 uses `files`, v2 uses `filesystem`. */
  files?: E2BFilesystem;
  filesystem?: E2BFilesystem;
  kill(): Promise<void>;
  pause?(): Promise<void>;
  hibernate?(): Promise<void>;
  stop?(): Promise<void>;
  setTimeout?(ms: number): Promise<void>;
  setKeepAlive?(ms: number): Promise<void>;
}

interface E2BSandboxConstructor {
  create(
    templateOrOpts:
      | string
      | {
          metadata?: Record<string, string>;
          timeoutMs?: number;
          envs?: Record<string, string>;
        },
    opts?: {
      metadata?: Record<string, string>;
      timeoutMs?: number;
      envs?: Record<string, string>;
    },
  ): Promise<E2BSandboxInstance>;
  connect(sandboxId: string): Promise<E2BSandboxInstance>;
}

/**
 * E2B cloud sandbox provider for production use.
 */
export class E2BProvider implements ISandboxProvider {
  private getApiKey(): string {
    const key = process.env.E2B_API_KEY;
    if (!key) throw new Error("E2B_API_KEY environment variable is required");
    return key;
  }

  private async getSDK(): Promise<{ Sandbox: E2BSandboxConstructor }> {
    const mod = await import("@e2b/code-interpreter");
    return { Sandbox: mod.Sandbox as unknown as E2BSandboxConstructor };
  }

  async getSandboxOrNull(sandboxId: string): Promise<ISandboxSession | null> {
    try {
      this.getApiKey();
      const { Sandbox } = await this.getSDK();
      const sandbox = await Sandbox.connect(sandboxId);
      return new E2BSandboxSession(sandboxId, sandbox);
    } catch {
      return null;
    }
  }

  async getOrCreateSandbox(
    sandboxId: string | null,
    options: CreateSandboxOptions,
  ): Promise<ISandboxSession> {
    this.getApiKey();

    if (sandboxId) {
      const existing = await this.getSandboxOrNull(sandboxId);
      if (existing) return existing;
    }

    const { Sandbox } = await this.getSDK();
    const timeout = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

    const createOpts = {
      metadata: options.metadata,
      timeoutMs: timeout,
      envs: options.envVars,
    };

    const sandbox = options.templateId
      ? await Sandbox.create(options.templateId, createOpts)
      : await Sandbox.create(createOpts);

    // Create repo directory
    const fs = sandbox.files ?? sandbox.filesystem;
    if (fs) await fs.makeDir(REPO_DIR);

    return new E2BSandboxSession(sandbox.sandboxId, sandbox);
  }

  async hibernateById(sandboxId: string): Promise<void> {
    this.getApiKey();
    const { Sandbox } = await this.getSDK();
    const sandbox = await Sandbox.connect(sandboxId);
    const pauseFn = sandbox.pause ?? sandbox.hibernate ?? sandbox.stop;
    if (pauseFn) await pauseFn.call(sandbox);
  }

  async extendLife(sandboxId: string): Promise<void> {
    this.getApiKey();
    const { Sandbox } = await this.getSDK();
    const sandbox = await Sandbox.connect(sandboxId);
    const setTimeoutFn = sandbox.setTimeout ?? sandbox.setKeepAlive;
    if (setTimeoutFn) await setTimeoutFn.call(sandbox, DEFAULT_TIMEOUT_MS);
  }
}

/** Helper to get the filesystem object from either SDK version. */
function getFs(sandbox: E2BSandboxInstance): E2BFilesystem {
  const fs = sandbox.files ?? sandbox.filesystem;
  if (!fs) throw new Error("E2B sandbox has no filesystem interface");
  return fs;
}

/** Session wrapper around an E2B sandbox instance. */
class E2BSandboxSession implements ISandboxSession {
  readonly sandboxProvider: SandboxProvider = "e2b";
  readonly homeDir = HOME_DIR;
  readonly repoDir = REPO_DIR;

  constructor(
    readonly sandboxId: string,
    private readonly sandbox: E2BSandboxInstance,
  ) {}

  getExecEndpoint(): string {
    return this.sandboxId;
  }

  async runCommand(
    command: string,
    options?: RunCommandOptions,
  ): Promise<CommandResult> {
    const result = await this.sandbox.commands.run(command, {
      timeoutMs: options?.timeoutMs,
      cwd: options?.cwd,
      envs: options?.envVars,
    });

    return {
      exitCode: result.exitCode ?? 0,
      stdout: result.stdout ?? "",
      stderr: result.stderr ?? "",
    };
  }

  async runBackgroundCommand(
    command: string,
    options?: RunCommandOptions,
  ): Promise<void> {
    await this.sandbox.commands.run(command, {
      timeoutMs: options?.timeoutMs,
      cwd: options?.cwd,
      envs: options?.envVars,
      background: true,
    });
  }

  async shutdown(): Promise<void> {
    await this.sandbox.kill();
  }

  async hibernate(): Promise<void> {
    const pauseFn = this.sandbox.pause ?? this.sandbox.hibernate;
    if (pauseFn) await pauseFn.call(this.sandbox);
  }

  async readTextFile(path: string): Promise<string> {
    return await getFs(this.sandbox).read(path);
  }

  async writeTextFile(path: string, content: string): Promise<void> {
    await getFs(this.sandbox).write(path, content);
  }

  async writeFile(path: string, content: Uint8Array): Promise<void> {
    await getFs(this.sandbox).write(path, content);
  }
}
