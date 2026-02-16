import type { DaemonOptions, ISandboxSession } from "./types.js";
import { makeEmitter } from "./emitter.js";

export const DAEMON_DIR = "/home/user/.fennec";
const DAEMON_BUNDLE_PATH = `${DAEMON_DIR}/daemon.js`;
export const MCP_SERVER_PATH = `${DAEMON_DIR}/mcp-server.mjs`;
export const DAEMON_MCP_CONFIG_PATH = `${DAEMON_DIR}/mcp.json`;
const DAEMON_PID_PATH = `${DAEMON_DIR}/daemon.pid`;
const DAEMON_HASH_PATH = `${DAEMON_DIR}/daemon.hash`;

const READY_CHECK_ATTEMPTS = 20;
const READY_CHECK_INTERVAL_MS = 500;

/** Install the daemon bundle and MCP config into a sandbox. */
export async function installDaemon(
  session: ISandboxSession,
  options: DaemonOptions,
): Promise<void> {
  const emit = makeEmitter(session, options.onStatusUpdate);
  emit("provisioning", "Installing daemon...");

  // Create daemon directory
  await session.runCommand(`mkdir -p ${DAEMON_DIR}`);

  // Write daemon bundle
  if (typeof options.daemonBundle === "string") {
    await session.writeTextFile(DAEMON_BUNDLE_PATH, options.daemonBundle);
  } else {
    await session.writeFile(DAEMON_BUNDLE_PATH, options.daemonBundle);
  }

  // Write hash for update detection
  const hash = await computeHash(options.daemonBundle);
  await session.writeTextFile(DAEMON_HASH_PATH, hash);

  // Write MCP server bundle if provided
  if (options.mcpServerBundle) {
    if (typeof options.mcpServerBundle === "string") {
      await session.writeTextFile(MCP_SERVER_PATH, options.mcpServerBundle);
    } else {
      await session.writeFile(MCP_SERVER_PATH, options.mcpServerBundle);
    }
  }

  // Write MCP config if provided
  if (options.mcpConfig) {
    await session.writeTextFile(
      DAEMON_MCP_CONFIG_PATH,
      JSON.stringify(options.mcpConfig, null, 2),
    );
  }

  emit("provisioning", "Daemon installed");
}

/** Start the daemon process in the sandbox. */
export async function startDaemon(
  session: ISandboxSession,
  options: DaemonOptions,
): Promise<void> {
  const emit = makeEmitter(session, options.onStatusUpdate);
  emit("booting", "Starting daemon...");

  // Kill any existing daemon process
  await session.runCommand(
    `[ -f ${DAEMON_PID_PATH} ] && kill $(cat ${DAEMON_PID_PATH}) 2>/dev/null; true`,
  );

  // Build daemon start command with optional MCP config
  const mcpFlag = options.mcpConfig
    ? ` --mcp-config ${DAEMON_MCP_CONFIG_PATH}`
    : "";

  // Start daemon in background
  await session.runBackgroundCommand(
    `cd ${DAEMON_DIR} && node ${DAEMON_BUNDLE_PATH}${mcpFlag} > ${DAEMON_DIR}/daemon.log 2>&1 & echo $! > ${DAEMON_PID_PATH}`,
  );

  emit("booting", "Daemon process started");
}

/**
 * Wait for the daemon to be ready by checking a health endpoint.
 * Retries up to READY_CHECK_ATTEMPTS times with READY_CHECK_INTERVAL_MS between attempts.
 */
export async function waitForDaemonReady(
  session: ISandboxSession,
): Promise<void> {
  for (let i = 0; i < READY_CHECK_ATTEMPTS; i++) {
    const result = await session.runCommand(
      `curl -sf http://localhost:7832/health 2>/dev/null || echo "not_ready"`,
    );

    if (result.exitCode === 0 && !result.stdout.includes("not_ready")) {
      return;
    }

    // Wait before next attempt
    await new Promise((resolve) =>
      setTimeout(resolve, READY_CHECK_INTERVAL_MS),
    );
  }

  throw new Error(
    `Daemon did not become ready after ${READY_CHECK_ATTEMPTS * READY_CHECK_INTERVAL_MS}ms`,
  );
}

/** Check if the daemon bundle needs updating, and update if so. */
export async function updateDaemonIfNeeded(
  session: ISandboxSession,
  newBundle: string | Uint8Array,
): Promise<boolean> {
  const newHash = await computeHash(newBundle);
  const currentHash = await session
    .readTextFile(DAEMON_HASH_PATH)
    .catch(() => "");

  if (currentHash.trim() === newHash) {
    return false; // Already up to date
  }

  // Write new bundle and hash
  if (typeof newBundle === "string") {
    await session.writeTextFile(DAEMON_BUNDLE_PATH, newBundle);
  } else {
    await session.writeFile(DAEMON_BUNDLE_PATH, newBundle);
  }
  await session.writeTextFile(DAEMON_HASH_PATH, newHash);

  return true; // Updated
}

/** Send a JSON message to the daemon via temp file + curl. */
export async function sendMessageToDaemon(
  session: ISandboxSession,
  message: Record<string, unknown>,
): Promise<string> {
  const payload = JSON.stringify(message);
  const tmpFile = `/tmp/fennec-msg-${Date.now()}.json`;

  await session.writeTextFile(tmpFile, payload);

  try {
    const result = await session.runCommand(
      `curl -sf -X POST -H "Content-Type: application/json" -d @${tmpFile} http://localhost:7832/message`,
    );

    if (result.exitCode !== 0) {
      throw new Error(`Failed to send message to daemon: ${result.stderr}`);
    }

    return result.stdout;
  } finally {
    await session.runCommand(`rm -f ${tmpFile}`).catch(() => {});
  }
}

async function computeHash(content: string | Uint8Array): Promise<string> {
  const { createHash } = await import("node:crypto");
  const data = typeof content === "string" ? Buffer.from(content) : content;
  return createHash("sha256").update(data).digest("hex").slice(0, 16);
}
