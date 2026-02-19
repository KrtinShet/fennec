import type {
  CommandResult,
  CreateSandboxOptions,
  ISandboxProvider,
  ISandboxSession,
  RunCommandOptions,
  SandboxProvider,
} from "../types.js";

const NOT_IMPLEMENTED_MSG =
  "Daytona provider is not yet implemented. Use 'docker' for local development or 'e2b' for production.";

/**
 * Daytona sandbox provider stub.
 * Throws descriptive errors for all operations until the Daytona integration is implemented.
 */
export class DaytonaProvider implements ISandboxProvider {
  async getSandboxOrNull(_sandboxId: string): Promise<ISandboxSession | null> {
    throw new Error(NOT_IMPLEMENTED_MSG);
  }

  async getOrCreateSandbox(
    _sandboxId: string | null,
    _options: CreateSandboxOptions,
  ): Promise<ISandboxSession> {
    throw new Error(NOT_IMPLEMENTED_MSG);
  }

  async hibernateById(_sandboxId: string): Promise<void> {
    throw new Error(NOT_IMPLEMENTED_MSG);
  }

  async extendLife(_sandboxId: string): Promise<void> {
    throw new Error(NOT_IMPLEMENTED_MSG);
  }
}

/**
 * Daytona sandbox session stub.
 * Throws descriptive errors for all operations until the Daytona integration is implemented.
 */
export class DaytonaSandboxSession implements ISandboxSession {
  readonly sandboxProvider: SandboxProvider = "daytona";
  readonly homeDir = "/home/user";
  readonly repoDir = "/home/user/repo";

  constructor(readonly sandboxId: string) {
    throw new Error(NOT_IMPLEMENTED_MSG);
  }

  getExecEndpoint(): string {
    throw new Error(NOT_IMPLEMENTED_MSG);
  }

  async runCommand(
    _command: string,
    _options?: RunCommandOptions,
  ): Promise<CommandResult> {
    throw new Error(NOT_IMPLEMENTED_MSG);
  }

  async runBackgroundCommand(
    _command: string,
    _options?: RunCommandOptions,
  ): Promise<void> {
    throw new Error(NOT_IMPLEMENTED_MSG);
  }

  async shutdown(): Promise<void> {
    throw new Error(NOT_IMPLEMENTED_MSG);
  }

  async hibernate(): Promise<void> {
    throw new Error(NOT_IMPLEMENTED_MSG);
  }

  async readTextFile(_path: string): Promise<string> {
    throw new Error(NOT_IMPLEMENTED_MSG);
  }

  async writeTextFile(_path: string, _content: string): Promise<void> {
    throw new Error(NOT_IMPLEMENTED_MSG);
  }

  async writeFile(_path: string, _content: Uint8Array): Promise<void> {
    throw new Error(NOT_IMPLEMENTED_MSG);
  }
}
