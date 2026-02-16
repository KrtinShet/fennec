/** Supported sandbox provider backends. */
export type SandboxProvider = "e2b" | "docker" | "daytona" | "mock";

/** Lifecycle states of a sandbox instance. */
export type SandboxStatus =
  | "provisioning"
  | "booting"
  | "running"
  | "paused"
  | "hibernated"
  | "stopped"
  | "error";

/** Resource tier for sandbox allocation. */
export type SandboxSize = "small" | "large";

/** Options for creating or resuming a sandbox. */
export interface CreateSandboxOptions {
  provider: SandboxProvider;
  templateId?: string;
  envVars?: Record<string, string>;
  metadata?: Record<string, string>;
  timeoutMs?: number;
  size?: SandboxSize;
}

/** Result of executing a command inside a sandbox. */
export interface CommandResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

/** Options for running a command inside a sandbox. */
export interface RunCommandOptions {
  timeoutMs?: number;
  cwd?: string;
  envVars?: Record<string, string>;
}

/** Callback payload for sandbox status transitions. */
export interface SandboxStatusUpdate {
  sandboxId: string;
  status: SandboxStatus;
  message?: string;
  timestamp: Date;
}

/** Status update callback signature. */
export type StatusUpdateCallback = (update: SandboxStatusUpdate) => void;

/** Provider interface for managing sandbox lifecycle. */
export interface ISandboxProvider {
  /** Retrieve an existing sandbox session, or null if not found / not running. */
  getSandboxOrNull(sandboxId: string): Promise<ISandboxSession | null>;

  /** Get an existing sandbox or create a new one. */
  getOrCreateSandbox(
    sandboxId: string | null,
    options: CreateSandboxOptions,
  ): Promise<ISandboxSession>;

  /** Hibernate (pause) a sandbox by ID, preserving its filesystem. */
  hibernateById(sandboxId: string): Promise<void>;

  /** Extend the timeout / keep-alive of a running sandbox. */
  extendLife(sandboxId: string): Promise<void>;
}

/** Session interface for interacting with a running sandbox. */
export interface ISandboxSession {
  readonly sandboxId: string;
  readonly sandboxProvider: SandboxProvider;
  readonly homeDir: string;
  readonly repoDir: string;

  /** Hibernate the sandbox, preserving filesystem state. */
  hibernate(): Promise<void>;

  /** Execute a command and wait for completion. */
  runCommand(
    command: string,
    options?: RunCommandOptions,
  ): Promise<CommandResult>;

  /** Start a background command (fire-and-forget). */
  runBackgroundCommand(
    command: string,
    options?: RunCommandOptions,
  ): Promise<void>;

  /** Gracefully shut down and remove the sandbox. */
  shutdown(): Promise<void>;

  /** Read a text file from the sandbox filesystem. */
  readTextFile(path: string): Promise<string>;

  /** Write a text file to the sandbox filesystem. */
  writeTextFile(path: string, content: string): Promise<void>;

  /** Write binary data to the sandbox filesystem. */
  writeFile(path: string, content: Uint8Array): Promise<void>;
}

/** Options for high-level sandbox orchestration. */
export interface SandboxOrchestrationOptions {
  provider: SandboxProvider;
  sandboxId?: string | null;
  templateId?: string;
  envVars?: Record<string, string>;
  metadata?: Record<string, string>;
  timeoutMs?: number;
  size?: SandboxSize;
  onStatusUpdate?: StatusUpdateCallback;
}

/** Options for sandbox setup (git clone, branch, etc.). */
export interface SandboxSetupOptions {
  repoUrl: string;
  branch?: string;
  threadId: string;
  gitUser?: { name: string; email: string };
  ghToken?: string;
  onStatusUpdate?: StatusUpdateCallback;
}

/** Options for daemon management inside a sandbox. */
export interface DaemonOptions {
  daemonBundle: string | Uint8Array;
  mcpServerBundle?: string | Uint8Array;
  mcpConfig?: Record<string, unknown>;
  onStatusUpdate?: StatusUpdateCallback;
}
