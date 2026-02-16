export type {
  LogLevel,
  OutputFormat,
  LogData,
  LogEntry,
} from "./logger.types.js";
import type {
  LogLevel,
  LogData,
  OutputFormat,
  LogEntry,
} from "./logger.types.js";

/**
 * Structured logger for the daemon process.
 * Supports text and JSON output formats.
 */
export class Logger {
  private outputFormat: OutputFormat;

  constructor(outputFormat: OutputFormat = "text") {
    this.outputFormat = outputFormat;
  }

  private formatMessage(
    level: LogLevel,
    message: string,
    data?: LogData,
  ): string {
    if (this.outputFormat === "text") {
      const parts = [message];
      for (const [k, v] of Object.entries(data || {})) {
        parts.push(`${k}: ${v}`);
      }
      return parts.join(" ");
    }
    const logEntry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      ...(data && { data }),
    };
    return JSON.stringify(logEntry);
  }

  info(message: string, data?: LogData): void {
    console.log(this.formatMessage("info", message, data));
  }

  error(message: string, data?: LogData): void {
    console.error(this.formatMessage("error", message, data));
  }

  warn(message: string, data?: LogData): void {
    console.warn(this.formatMessage("warn", message, data));
  }

  debug(message: string, data?: LogData): void {
    console.debug(this.formatMessage("debug", message, data));
  }
}
