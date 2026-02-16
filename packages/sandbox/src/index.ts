// Types
export type {
  SandboxProvider,
  SandboxStatus,
  SandboxSize,
  CreateSandboxOptions,
  CommandResult,
  RunCommandOptions,
  SandboxStatusUpdate,
  StatusUpdateCallback,
  ISandboxProvider,
  ISandboxSession,
  SandboxOrchestrationOptions,
  SandboxSetupOptions,
  DaemonOptions,
} from "./types.js";

// Provider factory
export { getSandboxProvider, getDefaultProvider } from "./provider.js";

// Orchestration
export {
  getOrCreateSandbox,
  hibernateSandbox,
  extendSandboxLife,
} from "./sandbox.js";

// Setup
export { setupSandboxOneTime, setupSandboxEveryTime } from "./setup.js";

// Environment
export { getSandboxEnv } from "./env.js";

// MCP Config
export { buildMcpConfig, type McpConfigOptions } from "./mcp-config.js";

// Daemon
export {
  installDaemon,
  startDaemon,
  waitForDaemonReady,
  updateDaemonIfNeeded,
  sendMessageToDaemon,
  DAEMON_DIR,
  MCP_SERVER_PATH,
  DAEMON_MCP_CONFIG_PATH,
} from "./daemon.js";
