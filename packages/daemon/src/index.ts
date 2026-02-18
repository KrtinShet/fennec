#!/usr/bin/env node

import { parseArgs } from "node:util";
import { FennecDaemon } from "./daemon.js";
import { DaemonRuntime, writeToUnixSocket } from "./runtime.js";
import { defaultUnixSocketPath, DAEMON_VERSION } from "./shared.js";

/**
 * Fennec Daemon Service
 *
 * A daemon that listens on a Unix socket for commands and spawns
 * Claude Code agent processes to handle thread messages.
 */

function parseCliArgs(): {
  version: boolean;
  write: boolean;
  timeout: number;
  url: string;
  outputFormat: "text" | "json";
  mcpConfigPath: string | undefined;
} {
  const { values } = parseArgs({
    args: process.argv.slice(2),
    options: {
      version: { type: "boolean", short: "v" },
      url: { type: "string", short: "u", default: "http://localhost:8889" },
      "output-format": { type: "string", default: "text" },
      "mcp-config-path": { type: "string" },
      write: { type: "boolean", default: false },
      timeout: { type: "string", default: "2000" },
      help: { type: "boolean", short: "h" },
    },
    strict: false,
    allowPositionals: false,
  });

  if (values.help) {
    console.log(`
Usage: fennec-daemon [options]
Version: v${DAEMON_VERSION}

Options:
  -v, --version                Show version
  -u, --url <url>              Server URL (default: http://localhost:8889)
  -w, --write                  Write a message to the Unix socket
  -t, --timeout <timeout>      Timeout in milliseconds (default: 2000)
  --output-format <format>     Output format: text or json (default: text)
  --mcp-config-path <path>     MCP config path
  -h, --help                   Show this help message

The daemon creates a Unix socket at /tmp/fennec-daemon.sock and listens for JSON messages.

Examples:
  fennec-daemon
  fennec-daemon -u https://api.example.com
  fennec-daemon --output-format json
  echo '{"type":"ping"}' | fennec-daemon --write
`);
    process.exit(0);
  }

  const outputFormat = values["output-format"] as string;
  if (outputFormat !== "text" && outputFormat !== "json") {
    console.error("Invalid output format. Must be 'text' or 'json'");
    process.exit(1);
  }

  return {
    version: !!values["version"],
    write: !!values["write"],
    url: values["url"] as string,
    outputFormat: outputFormat as "text" | "json",
    mcpConfigPath: values["mcp-config-path"] as string | undefined,
    timeout: parseInt(values["timeout"] as string, 10) || 2000,
  };
}

async function readStdinOrTimeout(timeoutMs: number): Promise<string> {
  const result = await Promise.race([
    new Promise<string>((resolve) => {
      let data = "";
      process.stdin.setEncoding("utf8");
      process.stdin.on("data", (chunk) => {
        data += chunk;
      });
      process.stdin.on("end", () => {
        resolve(data);
      });
    }),
    new Promise<{ timeout: true }>((resolve) => {
      setTimeout(() => resolve({ timeout: true }), timeoutMs);
    }),
  ]);
  if (typeof result === "object" && "timeout" in result) {
    throw new Error("Timeout reading stdin");
  }
  return result;
}

// ---------- Main ----------

try {
  const cliArgs = parseCliArgs();

  if (cliArgs.version) {
    console.log(`Fennec Daemon v${DAEMON_VERSION}`);
    process.exit(0);
  }

  if (cliArgs.write) {
    const timeoutMs = cliArgs.timeout;
    const startTime = Date.now();
    readStdinOrTimeout(timeoutMs)
      .then((stdinData) =>
        writeToUnixSocket({
          unixSocketPath: defaultUnixSocketPath,
          dataStr: stdinData,
          timeout: timeoutMs,
        }),
      )
      .then(() => {
        console.log(
          `Message written to Unix socket (took ${Date.now() - startTime}ms)`,
        );
        process.exit(0);
      })
      .catch((error) => {
        console.error("Failed to write message to Unix socket:", error);
        process.exit(1);
      });
  } else {
    const runtime = new DaemonRuntime({
      url: cliArgs.url,
      outputFormat: cliArgs.outputFormat,
      unixSocketPath: defaultUnixSocketPath,
    });
    const daemon = new FennecDaemon({
      runtime,
      mcpConfigPath: cliArgs.mcpConfigPath,
    });
    daemon.start().catch((error) => {
      console.error("Failed to start daemon:", error);
      process.exit(1);
    });
  }
} catch (error) {
  console.error("Failed to parse arguments:", error);
  process.exit(1);
}
