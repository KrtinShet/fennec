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

/**
 * E2B cloud sandbox provider for production use.
 * Uses `any` casts for E2B SDK calls since the API surface varies between versions.
 */
export class E2BProvider implements ISandboxProvider {
  private getApiKey(): string {
    const key = process.env.E2B_API_KEY;
    if (!key) throw new Error("E2B_API_KEY environment variable is required");
    return key;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private async getSDK(): Promise<{ Sandbox: any }> {
    const mod = await import("@e2b/code-interpreter");
    return { Sandbox: mod.Sandbox };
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
    await fs.makeDir(REPO_DIR);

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

/** Session wrapper around an E2B sandbox instance. */
class E2BSandboxSession implements ISandboxSession {
  readonly sandboxProvider: SandboxProvider = "e2b";
  readonly homeDir = HOME_DIR;
  readonly repoDir = REPO_DIR;

  constructor(
    readonly sandboxId: string,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    private readonly sandbox: any,
  ) {}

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
    const fs = this.sandbox.files ?? this.sandbox.filesystem;
    return await fs.read(path);
  }

  async writeTextFile(path: string, content: string): Promise<void> {
    const fs = this.sandbox.files ?? this.sandbox.filesystem;
    await fs.write(path, content);
  }

  async writeFile(path: string, content: Uint8Array): Promise<void> {
    const fs = this.sandbox.files ?? this.sandbox.filesystem;
    await fs.write(path, content);
  }
}
