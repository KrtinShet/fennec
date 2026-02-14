import type { Logger } from "./logger.js";
import type { DaemonEventAPIBody } from "./shared.js";

/**
 * Runtime interface that the daemon depends on.
 * Abstracts system operations for testability.
 */
export interface IDaemonRuntime {
  url: string;
  unixSocketPath: string;
  readonly logger: Logger;
  readonly normalizedUrl: string;

  teardown: () => Promise<void>;
  onTeardown: (callback: () => Promise<void> | void) => void;

  serverPost: (body: DaemonEventAPIBody, token: string) => Promise<void>;
  listenToUnixSocket: (callback: (data: string) => void) => Promise<void>;

  exitProcess: () => void;
  killChildProcessGroup: (pid: number) => void;

  writeFileSync: (path: string, data: string) => void;
  readFileSync: (path: string) => string;
  appendFileSync: (path: string, data: string) => void;

  spawnCommandLine: (
    command: string,
    options: {
      env: Record<string, string | undefined>;
      onStdoutLine: (line: string) => void;
      onStderr: (data: string) => void;
      onError: (error: Error) => void;
      onClose: (code: number | null) => void;
    },
  ) => {
    processId: number | undefined;
    pollInterval: NodeJS.Timeout | undefined;
  };
}
