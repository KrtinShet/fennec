import pino from "pino";
import type { DaemonConfig } from "./config.js";

export function createLogger(config: DaemonConfig): pino.Logger {
  return pino({
    name: "fennec-daemon",
    level: config.logLevel,
  });
}

export type Logger = pino.Logger;
