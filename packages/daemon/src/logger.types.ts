/**
 * Log level for structured logging.
 */
export type LogLevel = "info" | "error" | "warn" | "debug";

/**
 * Output format for logs (text or JSON).
 */
export type OutputFormat = "text" | "json";

/**
 * Custom data associated with a log entry.
 */
export type LogData = Record<string, unknown>;

/**
 * Structured log entry.
 */
export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  data?: LogData;
}
