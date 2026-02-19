import type {
  CommandResult,
  CreateSandboxOptions,
  ISandboxProvider,
  ISandboxSession,
  RunCommandOptions,
  SandboxProvider,
} from "../types.js";
import { nanoid } from "nanoid";

const HOME_DIR = "/home/user";
const REPO_DIR = `${HOME_DIR}/repo`;

/** In-memory mock provider for testing. */
export class MockProvider implements ISandboxProvider {
  private sessions = new Map<string, MockSandboxSession>();

  async getSandboxOrNull(sandboxId: string): Promise<ISandboxSession | null> {
    return this.sessions.get(sandboxId) ?? null;
  }

  async getOrCreateSandbox(
    sandboxId: string | null,
    _options: CreateSandboxOptions,
  ): Promise<ISandboxSession> {
    if (sandboxId) {
      const existing = this.sessions.get(sandboxId);
      if (existing) return existing;
    }

    const id = sandboxId ?? `mock-${nanoid(12)}`;
    const session = new MockSandboxSession(id);
    this.sessions.set(id, session);
    return session;
  }

  async hibernateById(sandboxId: string): Promise<void> {
    this.sessions.delete(sandboxId);
  }

  async extendLife(_sandboxId: string): Promise<void> {
    // No-op
  }
}

/** Mock session that tracks commands and files in memory. */
export class MockSandboxSession implements ISandboxSession {
  readonly sandboxProvider: SandboxProvider = "mock";
  readonly homeDir = HOME_DIR;
  readonly repoDir = REPO_DIR;

  /** Recorded commands for test assertions. */
  readonly commandHistory: Array<{
    command: string;
    options?: RunCommandOptions;
  }> = [];
  /** In-memory filesystem for test assertions. */
  readonly files = new Map<string, string>();

  private _hibernated = false;
  private _shutdown = false;

  constructor(readonly sandboxId: string) {}

  getExecEndpoint(): string {
    return this.sandboxId;
  }

  get isHibernated(): boolean {
    return this._hibernated;
  }
  get isShutdown(): boolean {
    return this._shutdown;
  }

  async runCommand(
    command: string,
    options?: RunCommandOptions,
  ): Promise<CommandResult> {
    this.commandHistory.push({ command, options });
    return { exitCode: 0, stdout: "", stderr: "" };
  }

  async runBackgroundCommand(
    command: string,
    options?: RunCommandOptions,
  ): Promise<void> {
    this.commandHistory.push({ command, options });
  }

  async shutdown(): Promise<void> {
    this._shutdown = true;
  }

  async hibernate(): Promise<void> {
    this._hibernated = true;
  }

  async readTextFile(path: string): Promise<string> {
    return this.files.get(path) ?? "";
  }

  async writeTextFile(path: string, content: string): Promise<void> {
    this.files.set(path, content);
  }

  async writeFile(path: string, content: Uint8Array): Promise<void> {
    this.files.set(path, new TextDecoder().decode(content));
  }
}
