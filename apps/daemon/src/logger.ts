import pino from "pino";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { DaemonConfig } from "./config.js";

export function createLogger(config: DaemonConfig): pino.Logger {
  const logDir = join(config.dataDir, "logs");
  mkdirSync(logDir, { recursive: true });

  const logFilePath = join(logDir, "daemon.log");

  return pino({
    name: "fennec-daemon",
    level: config.logLevel,
    transport: {
      targets: [
        {
          target: "pino/file",
          options: { destination: 1 }, // stdout
          level: config.logLevel,
        },
        {
          target: "pino/file",
          options: { destination: logFilePath, mkdir: true },
          level: config.logLevel,
        },
      ],
    },
  });
}

export type Logger = pino.Logger;
